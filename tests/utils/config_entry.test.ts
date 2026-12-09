import assert from 'assert';
import { MessageBase } from 'home-assistant-js-websocket';
import { renderTemplate } from '../../src';
import { entityRegistry, eventCallbacks, hass } from '../hass';

const tick = () => new Promise((resolve) => setTimeout(resolve));
const update = (data: object) =>
	eventCallbacks['entity_registry_updated']({ data });
// Forget what was fetched, as after reconnecting to Home Assistant
const reconnect = () => eventCallbacks['ready']();

describe('config_entry_id', () => {
	const sendMessagePromise = hass.connection.sendMessagePromise;
	const sent: string[] = [];
	before(() => {
		reconnect();
		hass.connection.sendMessagePromise = <Result>(message: MessageBase) => {
			sent.push(message.type);
			return sendMessagePromise<Result>(message);
		};
	});
	after(() => {
		hass.connection.sendMessagePromise = sendMessagePromise;
		reconnect();
		// Only the entries asked for are fetched, never the whole entity registry
		assert(sent.includes('config/entity_registry/get_entries'));
		assert(!sent.includes('config/entity_registry/list'));
	});

	it('should return the config entry of the entity device', () => {
		assert.equal(
			renderTemplate(hass, '{{ config_entry_id("light.driveway_light_1") }}'),
			'93277d23619a17d4e4e55ca7a7e3190f',
		);
	});

	it('should return the config entry of a device without config_entries', () => {
		// Devices have a single config_entry_id since Home Assistant 2026.8, config_entries is deprecated
		const device = hass.devices['1c81fa4a8d5d3bbc8a9fcf3b9b88b178'];
		const newHass = {
			...hass,
			devices: {
				...hass.devices,
				[device.id]: {
					...device,
					config_entries: [],
					config_entry_id: '93277d23619a17d4e4e55ca7a7e3190f',
				},
			},
		};
		assert.equal(
			renderTemplate(
				newHass,
				'{{ config_entry_id("light.driveway_light_1") }}',
			),
			'93277d23619a17d4e4e55ca7a7e3190f',
		);
	});

	it('should fetch the config entry of an entity on a device of another integration', async () => {
		const helperHass = {
			...hass,
			entities: {
				...hass.entities,
				'sensor.driveway_light_1_energy': {
					entity_id: 'sensor.driveway_light_1_energy',
					device_id: '1c81fa4a8d5d3bbc8a9fcf3b9b88b178',
					labels: [],
					platform: 'integration',
				},
			},
		};
		const template = '{{ config_entry_id("sensor.driveway_light_1_energy") }}';
		renderTemplate(helperHass, template);
		await tick();
		assert.equal(
			renderTemplate(helperHass, template),
			'4f5b4f0bd3e1a5f6e1c1d3c2b8a9e7d6',
		);
	});

	it('should fetch the config entry of an entity missing from hass.entities', async () => {
		renderTemplate(hass, '{{ config_entry_id("light.ceiling_bulb_1") }}');
		renderTemplate(hass, '{{ "light.ceiling_bulb_2" | config_entry_id }}');
		// Must not make Home Assistant reject the request for the others
		renderTemplate(hass, '{{ config_entry_id("not an entity") }}');
		await tick();
		assert.equal(
			renderTemplate(hass, '{{ config_entry_id("light.ceiling_bulb_1") }}'),
			'6e90d52c9ed31698e6be9a5b2df42c74',
		);
		assert.equal(
			renderTemplate(hass, '{{ "light.ceiling_bulb_2" | config_entry_id }}'),
			'b2a208c58f6ed7b83b83e0ced9392303',
		);
	});

	it('should return undefined for an invalid entity ID', async () => {
		renderTemplate(hass, '{{ "light.ceiling_bulb_3" | config_entry_id }}');
		await tick();
		assert.equal(
			renderTemplate(hass, '{{ "light.ceiling_bulb_3" | config_entry_id }}'),
			'',
		);
	});

	it('should fetch the config entry again when it changes', async () => {
		entityRegistry[0].config_entry_id = 'b2a208c58f6ed7b83b83e0ced9392303';
		try {
			update({
				action: 'update',
				entity_id: 'light.ceiling_bulb_1',
				changes: { config_entry_id: '6e90d52c9ed31698e6be9a5b2df42c74' },
			});
			await tick();
			assert.equal(
				renderTemplate(hass, '{{ config_entry_id("light.ceiling_bulb_1") }}'),
				'b2a208c58f6ed7b83b83e0ced9392303',
			);
		} finally {
			entityRegistry[0].config_entry_id = '6e90d52c9ed31698e6be9a5b2df42c74';
			reconnect();
		}
	});

	it('should fetch the new entity ID of a renamed entity', async () => {
		const template =
			'{{ config_entry_id("light.ceiling_bulb_9") }},{{ config_entry_id("light.ceiling_bulb_1") }}';
		renderTemplate(hass, template);
		await tick();
		entityRegistry[0].entity_id = 'light.ceiling_bulb_9';
		try {
			update({
				action: 'update',
				entity_id: 'light.ceiling_bulb_9',
				old_entity_id: 'light.ceiling_bulb_1',
				changes: { entity_id: 'light.ceiling_bulb_1' },
			});
			await tick();
			assert.equal(
				renderTemplate(hass, template),
				'6e90d52c9ed31698e6be9a5b2df42c74,',
			);
		} finally {
			entityRegistry[0].entity_id = 'light.ceiling_bulb_1';
			reconnect();
		}
	});

	it('should not apply a reply older than a registry event', async () => {
		const template = '{{ config_entry_id("light.ceiling_bulb_2") }}';
		const send = hass.connection.sendMessagePromise;
		// Home Assistant can send an event before the reply to an earlier request
		hass.connection.sendMessagePromise = <Result>(message: MessageBase) => {
			const reply = send<Result>(message);
			update({ action: 'remove', entity_id: 'light.ceiling_bulb_2' });
			return reply;
		};
		try {
			renderTemplate(hass, template);
			await tick();
		} finally {
			hass.connection.sendMessagePromise = send;
		}
		assert.equal(renderTemplate(hass, template), '');
		reconnect();
	});

	it('should fetch again after reconnecting', async () => {
		const template = '{{ config_entry_id("light.ceiling_bulb_2") }}';
		renderTemplate(hass, template);
		await tick();
		entityRegistry[1].config_entry_id = '6e90d52c9ed31698e6be9a5b2df42c74';
		try {
			reconnect();
			renderTemplate(hass, template);
			await tick();
			assert.equal(
				renderTemplate(hass, template),
				'6e90d52c9ed31698e6be9a5b2df42c74',
			);
		} finally {
			entityRegistry[1].config_entry_id = 'b2a208c58f6ed7b83b83e0ced9392303';
			reconnect();
		}
	});
});

describe('config_entry_attr', () => {
	it('should return the value of an attribute', () => {
		assert.equal(
			renderTemplate(
				hass,
				'{{ config_entry_attr("6e90d52c9ed31698e6be9a5b2df42c74", "state") }}',
			),
			'loaded',
		);
		assert.equal(
			renderTemplate(
				hass,
				'{{ "b2a208c58f6ed7b83b83e0ced9392303" | config_entry_attr("domain") }}',
			),
			'meross_lan',
		);
	});

	it('should return undefined for an invalid config entry ID', () => {
		assert.equal(
			renderTemplate(hass, '{{ "foobar" | config_entry_attr("domain") }}'),
			'',
		);
	});

	it('should throw an error if given an invalid attribute', () => {
		assert.throws(() =>
			renderTemplate(
				hass,
				'{{ config_entry_attr("6e90d52c9ed31698e6be9a5b2df42c74", "foobar") }}',
			),
		);
		assert.throws(() =>
			renderTemplate(
				hass,
				'{{ "b2a208c58f6ed7b83b83e0ced9392303" | config_entry_attr("modified_at") }}',
			),
		);
	});
});
