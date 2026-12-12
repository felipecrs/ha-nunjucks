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

/**
 * Fetch the entity registry, keeping the previous one until the new one arrives
 */
function fetchEntityRegistry(hass: HomeAssistant) {
	const promise: Promise<void> = (async () => {
		// TODO: use the config_entry_ids filter of config/entity_registry/list once https://github.com/home-assistant/core/pull/197726 is released
		const entities: EntityRegistryEntry[] =
			await hass.connection.sendMessagePromise({
				type: 'config/entity_registry/list',
			});
		registry = buildEntityRegistry(
			entities.map((entity) => [entity.entity_id, entity.config_entry_id]),
		);
	})().catch(() => {
		// Fetch it again the next time it is needed
		if (fetching == promise) {
			fetching = undefined;
		}
	});
	fetching = promise;
}

/**
 * Start fetching the entity registry the first time it is needed
 */
function loadEntityRegistry(hass?: HomeAssistant) {
	if (hass && !fetching) {
		fetchEntityRegistry(hass);
	}
	return registry;
}

/**
 * Fetch the entity registry again if it was needed, after a delay since the last call
 * @param {number} delay The delay in milliseconds
 */
export function refetchEntityRegistry(delay: number) {
	if (fetching || registry) {
		clearTimeout(timeout);
		timeout = setTimeout(
			() => fetchEntityRegistry(window.haNunjucks.hass),
			delay,
		);
	}
}

/**
 * Forget the entity registry, for tests
 */
export function resetEntityRegistry() {
	clearTimeout(timeout);
	registry = fetching = undefined;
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
 * @param {HomeAssistant} [hass] The Home Assistant object
 */
export function getEntityRegistry(hass?: HomeAssistant) {
	const loaded = loadEntityRegistry(hass);
	if (loaded) {
		return loaded;
	}

	const fromDevices = buildEntityRegistry(
		Object.keys(hass?.entities ?? {}).map((entityId) => [
			entityId,
			getDeviceConfigEntryId(hass!, entityId),
		]),
	);
	for (const entryId in window.haNunjucks.configEntries.entryId) {
		fromDevices.configEntryId2EntityIds[entryId] ??= [];
	}
	return fromDevices;
}

/** True when the object has no keys, without listing them all */
function isEmpty(object?: object) {
	for (const key in object) {
		return !key;
	}
	return true;
}

/**
 * Get the config entry ID of an entity, from its device when possible, otherwise from the entity registry
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 */
export function getConfigEntryId(hass: HomeAssistant, entityId: string) {
	// Until these arrive while the page loads, the device can't tell the config entry
	if (
		!hass?.entities ||
		!hass.devices ||
		isEmpty(window.haNunjucks.configEntries.entryId)
	) {
		return undefined;
	}
	return (
		getDeviceConfigEntryId(hass, entityId) ??
		loadEntityRegistry(hass)?.entityId2ConfigEntryId[entityId]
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

export function is_hidden_entity(hass: HomeAssistant, entity_id: string) {
	try {
		return hass.entities[entity_id].hidden ?? false;
	} catch {
		return false;
	}
}
