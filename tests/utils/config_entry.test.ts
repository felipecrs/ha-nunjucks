import assert from 'assert';
import { MessageBase } from 'home-assistant-js-websocket';
import { renderTemplate } from '../../src';
import { hass } from '../hass';

describe('config_entry_id', () => {
	const sendMessagePromise = hass.connection.sendMessagePromise;
	const sent: string[] = [];
	before(() => {
		hass.connection.sendMessagePromise = <Result>(message: MessageBase) => {
			sent.push(message.type);
			return sendMessagePromise<Result>(message);
		};
	});
	after(() => {
		hass.connection.sendMessagePromise = sendMessagePromise;
		// Only the entries asked for are fetched, never the whole entity registry
		assert.deepEqual(
			[...new Set(sent)],
			['config/entity_registry/get_entries'],
		);
	});

	it('should return the config entry of the entity device', () => {
		assert.equal(
			renderTemplate(hass, '{{ config_entry_id("light.driveway_light_1") }}'),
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
		await new Promise((resolve) => setTimeout(resolve));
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
		await new Promise((resolve) => setTimeout(resolve));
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
		await new Promise((resolve) => setTimeout(resolve));
		assert.equal(
			renderTemplate(hass, '{{ "light.ceiling_bulb_3" | config_entry_id }}'),
			'',
		);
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
