import { HomeAssistant } from '../models/interfaces/hass';
import { EntityRegistryEntry } from '../models/interfaces/registries';

interface EntityRegistry {
	entityId2ConfigEntryId: Record<string, string>;
	configEntryId2EntityIds: Record<string, string[]>;
}

let registry: EntityRegistry | undefined;
let fetching: Promise<void> | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;

function buildEntityRegistry(entities: [string, string | undefined][]) {
	const built: EntityRegistry = {
		entityId2ConfigEntryId: {},
		configEntryId2EntityIds: {},
	};
	for (const [entityId, configEntryId] of entities) {
		if (configEntryId) {
			built.entityId2ConfigEntryId[entityId] = configEntryId;
			(built.configEntryId2EntityIds[configEntryId] ??= []).push(entityId);
		}
	}
	return built;
}

async function fetchEntityRegistry(hass: HomeAssistant) {
	// TODO: use the config_entry_ids filter of config/entity_registry/list once https://github.com/home-assistant/core/pull/197548 is released
	const entities: EntityRegistryEntry[] =
		await hass.connection.sendMessagePromise({
			type: 'config/entity_registry/list',
		});
	registry = buildEntityRegistry(
		entities.map((entity) => [entity.entity_id, entity.config_entry_id]),
	);
}

/**
 * Get the config entry ID of an entity from its device, when that has one config entry of the entity's integration
 */
function getDeviceConfigEntryId(hass: HomeAssistant, entityId: string) {
	const entity = hass.entities?.[entityId];
	const device = hass.devices?.[entity?.device_id ?? ''];
	// Devices have a single config_entry_id since Home Assistant 2026.8
	const deviceEntryIds = device?.config_entry_id
		? [device.config_entry_id]
		: (device?.config_entries ?? []);
	// An entity can belong to a device of another integration, such as a helper
	const entryIds = deviceEntryIds.filter(
		(entryId) =>
			window.haNunjucks.configEntries.entryId[entryId]?.domain ==
			entity.platform,
	);
	return entryIds.length == 1 ? entryIds[0] : undefined;
}

/**
 * Get the entity registry, fetching it the first time it is needed.
 * Until it arrives, only has the entities whose device tells their config entry.
 * @param {HomeAssistant} hass The Home Assistant object
 */
export function getEntityRegistry(hass: HomeAssistant) {
	fetching ??= fetchEntityRegistry(hass).catch(() => {});
	if (registry) {
		return registry;
	}

	const fromDevices = buildEntityRegistry(
		Object.keys(hass.entities ?? {}).map((entityId) => [
			entityId,
			getDeviceConfigEntryId(hass, entityId),
		]),
	);
	for (const entryId in window.haNunjucks.configEntries.entryId) {
		fromDevices.configEntryId2EntityIds[entryId] ??= [];
	}
	return fromDevices;
}

/**
 * Get the config entry ID of an entity, from its device when possible, otherwise from the entity registry
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 */
export function getConfigEntryId(hass: HomeAssistant, entityId: string) {
	return (
		getDeviceConfigEntryId(hass, entityId) ??
		getEntityRegistry(hass).entityId2ConfigEntryId[entityId]
	);
}

/**
 * window.haNunjucks.entityRegistry, kept for code that reads it, such as universal-remote-card
 */
export const entityRegistry = {
	// Older ha-nunjucks copies call it after registry events, this one refetches by itself
	fetchRegistry() {},
	get entityId2ConfigEntryId() {
		return getEntityRegistry(window.haNunjucks.hass).entityId2ConfigEntryId;
	},
	get configEntryId2EntityIds() {
		return getEntityRegistry(window.haNunjucks.hass).configEntryId2EntityIds;
	},
};

/**
 * Fetch the entity registry again after it changes, once it was needed
 */
export function handleEntityRegistryUpdate() {
	if (fetching) {
		clearTimeout(timeout);
		timeout = setTimeout(() => {
			fetching = fetchEntityRegistry(window.haNunjucks.hass).catch(() => {});
		}, 500);
	}
}

/**
 * Forget the entity registry, such as after reconnecting to Home Assistant
 */
export function resetEntityRegistry() {
	clearTimeout(timeout);
	registry = fetching = undefined;
}

export function is_hidden_entity(hass: HomeAssistant, entity_id: string) {
	try {
		return hass.entities[entity_id].hidden ?? false;
	} catch {
		return false;
	}
}
