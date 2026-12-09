import assert from 'assert';
import { renderTemplate } from '../../src';
import { hass } from '../hass';

const tick = () => new Promise((resolve) => setTimeout(resolve));

describe('config_entry_id', () => {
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

	it('should return the config entry of an entity on a device of another integration', async () => {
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

	it('should return the config entry of an entity missing from hass.entities', async () => {
		renderTemplate(hass, '{{ config_entry_id("light.ceiling_bulb_1") }}');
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
