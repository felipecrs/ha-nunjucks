import assert from 'assert';
import { renderTemplate } from '../../src';
import { hass } from '../hass';

describe('integration_entities', () => {
	it('should return a stringified array of entity IDs given an integration', () => {
		assert.equal(
			renderTemplate(hass, '{{ integration_entities("meross_lan") }}'),
			'light.driveway_light_1,light.driveway_light_2,sensor.driveway_light_1_signal_strength',
		);
	});

	it('should return a stringified array of entity IDs given a config entry title', async () => {
		const template = '{{ integration_entities("Ceiling Light 1") }}';
		renderTemplate(hass, template);
		await new Promise((resolve) => setTimeout(resolve));
		assert.equal(renderTemplate(hass, template), 'light.ceiling_bulb_1');
	});

	it('should combine the entities of config entries sharing a title', async () => {
		// One of the two config entries titled "Ceiling Light 2" has no entities
		const template = '{{ integration_entities("Ceiling Light 2") }}';
		renderTemplate(hass, template);
		await new Promise((resolve) => setTimeout(resolve));
		assert.equal(renderTemplate(hass, template), 'light.ceiling_bulb_2');
	});
});
