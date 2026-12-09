import assert from 'assert';
import { renderTemplate } from '../../src';
import { eventCallbacks, hass } from '../hass';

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

	it('should follow entity registry updates', async () => {
		const template = '{{ integration_entities("Ceiling Light 1") }}';
		const update = (data: object) =>
			eventCallbacks['entity_registry_updated']({ data });

		update({ action: 'remove', entity_id: 'light.ceiling_bulb_1' });
		assert.equal(renderTemplate(hass, template), '');

		update({ action: 'create', entity_id: 'light.ceiling_bulb_1' });
		await new Promise((resolve) => setTimeout(resolve));
		assert.equal(renderTemplate(hass, template), 'light.ceiling_bulb_1');

		update({
			action: 'update',
			entity_id: 'light.ceiling_bulb_9',
			old_entity_id: 'light.ceiling_bulb_1',
			changes: { entity_id: 'light.ceiling_bulb_1' },
		});
		assert.equal(renderTemplate(hass, template), 'light.ceiling_bulb_9');
		update({
			action: 'update',
			entity_id: 'light.ceiling_bulb_1',
			old_entity_id: 'light.ceiling_bulb_9',
			changes: { entity_id: 'light.ceiling_bulb_9' },
		});
	});
});
