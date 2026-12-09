import assert from 'assert';
import { renderTemplate } from '../../src';
import { entityRegistry, eventCallbacks, hass, sentMessages } from '../hass';

const wait = (ms?: number) => new Promise((resolve) => setTimeout(resolve, ms));
const listsSent = () =>
	sentMessages.filter((type) => type == 'config/entity_registry/list').length;
const update = () =>
	eventCallbacks['entity_registry_updated']({
		data: { action: 'update', entity_id: 'light.ceiling_bulb_1', changes: {} },
	});
const template = '{{ config_entry_id("light.ceiling_bulb_1") }}';

// Messages sent while ha-nunjucks initialized, before any test
let initMessages: string[];
before(() => {
	initMessages = [...sentMessages];
});

describe('entity registry', () => {
	beforeEach(() => {
		window.haNunjucks.hass = hass;
		// Forget it, as after reconnecting to Home Assistant
		eventCallbacks['ready']();
	});

	it('should not be fetched on init', () => {
		assert(initMessages.includes('config/label_registry/list'));
		assert(!initMessages.includes('config/entity_registry/list'));
	});

	it('should be fetched once when first needed', async () => {
		const sent = listsSent();
		renderTemplate(hass, '{{ config_entry_id("light.driveway_light_1") }}');
		assert.equal(listsSent(), sent);

		renderTemplate(hass, template);
		renderTemplate(hass, '{{ integration_entities("Ceiling Light 1") }}');
		assert(window.haNunjucks.entityRegistry.configEntryId2EntityIds);
		await wait();
		assert.equal(listsSent(), sent + 1);
		assert.equal(
			renderTemplate(hass, template),
			'6e90d52c9ed31698e6be9a5b2df42c74',
		);
	});

	it('should be fetched again after it changes', async () => {
		renderTemplate(hass, template);
		await wait();
		const sent = listsSent();
		entityRegistry[0].config_entry_id = 'b2a208c58f6ed7b83b83e0ced9392303';
		try {
			update();
			update();
			await wait(600);
			assert.equal(listsSent(), sent + 1);
			assert.equal(
				renderTemplate(hass, template),
				'b2a208c58f6ed7b83b83e0ced9392303',
			);
		} finally {
			entityRegistry[0].config_entry_id = '6e90d52c9ed31698e6be9a5b2df42c74';
		}
	});

	it('should not be fetched after it changes until it is needed', async () => {
		const sent = listsSent();
		update();
		await wait(600);
		assert.equal(listsSent(), sent);
	});

	it('should be fetched again when needed after reconnecting', async () => {
		renderTemplate(hass, template);
		await wait();
		entityRegistry[0].config_entry_id = 'b2a208c58f6ed7b83b83e0ced9392303';
		try {
			const sent = listsSent();
			eventCallbacks['ready']();
			await wait();
			assert.equal(listsSent(), sent);

			renderTemplate(hass, template);
			await wait();
			assert.equal(
				renderTemplate(hass, template),
				'b2a208c58f6ed7b83b83e0ced9392303',
			);
		} finally {
			entityRegistry[0].config_entry_id = '6e90d52c9ed31698e6be9a5b2df42c74';
		}
	});

	it('should give the entities of each config entry before it arrives', () => {
		const { configEntryId2EntityIds } = window.haNunjucks.entityRegistry;
		assert.deepEqual(
			configEntryId2EntityIds['93277d23619a17d4e4e55ca7a7e3190f'],
			['light.driveway_light_1', 'sensor.driveway_light_1_signal_strength'],
		);
		// Its entity has no device
		assert.deepEqual(
			configEntryId2EntityIds['6e90d52c9ed31698e6be9a5b2df42c74'],
			[],
		);
	});

	it('should keep fetchRegistry for older ha-nunjucks copies', async () => {
		const sent = sentMessages.length;
		window.haNunjucks.entityRegistry.fetchRegistry();
		await wait();
		assert.equal(sentMessages.length, sent);
	});
});
