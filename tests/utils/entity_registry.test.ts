import assert from 'assert';
import { MessageBase } from 'home-assistant-js-websocket';
import { renderTemplate } from '../../src';
import { resetEntityRegistry } from '../../src/utils/entities';
import { entityRegistry, eventCallbacks, hass, sentMessages } from '../hass';

const wait = (ms?: number) => new Promise((resolve) => setTimeout(resolve, ms));
const listsSent = () =>
	sentMessages.filter((type) => type == 'config/entity_registry/list').length;
const update = () =>
	eventCallbacks['entity_registry_updated']({
		data: { action: 'update', entity_id: 'light.ceiling_bulb_1', changes: {} },
	});
const reconnect = () => eventCallbacks['ready']();
const template = '{{ config_entry_id("light.ceiling_bulb_1") }}';

// Messages sent while ha-nunjucks initialized, before any test
let initMessages: string[];
before(() => {
	initMessages = [...sentMessages];
});

describe('entity registry', () => {
	beforeEach(() => {
		window.haNunjucks.hass = hass;
		resetEntityRegistry();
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

	it('should not be fetched before the devices and config entries arrive', async () => {
		const sent = listsSent();
		assert.equal(renderTemplate({ ...hass, devices: null! }, template), '');

		const { configEntries } = window.haNunjucks;
		window.haNunjucks.configEntries = { entryId: {}, title2EntryId: {} };
		try {
			assert.equal(renderTemplate(hass, template), '');
		} finally {
			window.haNunjucks.configEntries = configEntries;
		}
		await wait();
		assert.equal(listsSent(), sent);
	});

	it('should not go through every entity when the device does not tell', () => {
		let listed = false;
		const entities = new Proxy(hass.entities, {
			ownKeys(target) {
				listed = true;
				return Reflect.ownKeys(target);
			},
		});
		renderTemplate({ ...hass, entities }, template);
		assert(!listed);
	});

	it('should be fetched again when needed after failing', async () => {
		const send = hass.connection.sendMessagePromise;
		hass.connection.sendMessagePromise = <Result>(message: MessageBase) => {
			hass.connection.sendMessagePromise = send;
			return Promise.reject(message) as Promise<Result>;
		};
		renderTemplate(hass, template);
		await wait();
		assert.equal(hass.connection.sendMessagePromise, send);

		renderTemplate(hass, template);
		await wait();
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

	it('should not be fetched after it changes or reconnecting until needed', async () => {
		const sent = listsSent();
		update();
		reconnect();
		await wait(600);
		assert.equal(listsSent(), sent);
	});

	it('should be fetched again after reconnecting', async () => {
		renderTemplate(hass, template);
		await wait();
		entityRegistry[0].config_entry_id = 'b2a208c58f6ed7b83b83e0ced9392303';
		try {
			const sent = listsSent();
			reconnect();
			// The previous one stays until the new one arrives
			assert.equal(
				renderTemplate(hass, template),
				'6e90d52c9ed31698e6be9a5b2df42c74',
			);
			await wait();
			await wait();
			assert.equal(listsSent(), sent + 1);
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

	it('should give empty entities of each config entry before init', async () => {
		const sent = listsSent();
		// @ts-expect-error Not set yet
		window.haNunjucks.hass = undefined;
		assert.deepEqual(
			window.haNunjucks.entityRegistry.configEntryId2EntityIds[
				'6e90d52c9ed31698e6be9a5b2df42c74'
			],
			[],
		);
		await wait();
		assert.equal(listsSent(), sent);
	});

	it('should keep fetchRegistry for older ha-nunjucks copies', async () => {
		const sent = sentMessages.length;
		window.haNunjucks.entityRegistry.fetchRegistry();
		await wait();
		assert.equal(sentMessages.length, sent);
	});

	it('should replace the one of an older ha-nunjucks copy on init', async () => {
		const ours = window.haNunjucks.entityRegistry;
		hass.connected = false;
		window.haNunjucks.version = '0.0.0';
		// @ts-expect-error A second copy of ha-nunjucks
		await import('../../src/index.ts?copy');
		// An older copy initialized while this one waits for the connection
		window.haNunjucks.entityRegistry = {
			...ours,
			fetchRegistry: () => {},
		};
		hass.connected = true;
		await wait(50);
		assert.equal(window.haNunjucks.entityRegistry, ours);
	});
});
