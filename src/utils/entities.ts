import { HomeAssistant } from '../models/interfaces/hass';
import {
	EntityRegistryEntry,
	EntityRegistryUpdate,
} from '../models/interfaces/registries';

// Home Assistant's entity ID format: it rejects a whole request for one invalid entity ID
const ENTITY_ID =
	/^(?!.*__)[\da-z](?:[\da-z_]*[\da-z])?\.[\da-z](?:[\da-z_]*[\da-z])?$/;

interface EntityRegistryState {
	// Config entry ID of each entity fetched: null if it has none, undefined while it is fetched
	configEntryIds: Record<string, string | null | undefined>;
	// undefined until the whole registry is requested, then false until it arrives
	loaded?: boolean;
	// Entity IDs of each config entry, built from configEntryIds once loaded
	entityIds?: Record<string, string[]>;
	// Number of registry events, and the number at the last one that changed each entity
	events: number;
	changedAt: Record<string, number>;
}

let state: EntityRegistryState;
let queue: Set<string> | undefined;

/**
 * Forget the fetched entity registry entries, such as after reconnecting to Home Assistant
 */
export function resetEntityRegistry() {
	state = { configEntryIds: {}, events: 0, changedAt: {} };
}
resetEntityRegistry();

/**
 * Store a fetched config entry ID, unless a registry event changed the entity after the request
 */
function setConfigEntryId(
	s: EntityRegistryState,
	requestedAt: number,
	entityId: string,
	configEntryId: string | null,
) {
	if ((s.changedAt[entityId] ?? 0) <= requestedAt) {
		s.configEntryIds[entityId] = configEntryId;
		s.entityIds = undefined;
	}
}

/**
 * Fetch the config entry ID of an entity from the entity registry.
 * Entities requested in the same tick share one request.
 * @param {string} entityId The entity ID
 */
function fetchConfigEntryId(entityId: string) {
	if (!(entityId in state.configEntryIds)) {
		// Mark as requested so renders until the reply don't request it again
		state.configEntryIds[entityId] = undefined;
	}

	if (!queue) {
		queue = new Set();
		setTimeout(async () => {
			const entityIds = [...queue!];
			queue = undefined;
			const s = state;
			const requestedAt = s.events;
			try {
				const entries =
					await window.haNunjucks.hass.connection.sendMessagePromise<
						Record<string, EntityRegistryEntry | null>
					>({
						type: 'config/entity_registry/get_entries',
						entity_ids: entityIds,
					});
				for (const entityId of entityIds) {
					setConfigEntryId(
						s,
						requestedAt,
						entityId,
						entries[entityId]?.config_entry_id ?? null,
					);
				}
			} catch {
				// Not requested again until reconnecting to Home Assistant
			}
		});
	}
	queue.add(entityId);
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
 * Get the config entry ID of an entity.
 * Read from its device when possible, otherwise from the entity registry, which is fetched on first use.
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 * @returns {string | undefined} The config entry ID, undefined if it has none or it is still being fetched
 */
export function getConfigEntryId(hass: HomeAssistant, entityId: string) {
	const configEntryId = getDeviceConfigEntryId(hass, entityId);
	if (configEntryId) {
		return configEntryId;
	}

	if (
		!(entityId in state.configEntryIds) &&
		!state.loaded &&
		ENTITY_ID.test(String(entityId).toLowerCase())
	) {
		fetchConfigEntryId(entityId);
	}
	return state.configEntryIds[entityId] ?? undefined;
}

/**
 * Fetch the whole entity registry the first time this is called.
 * Only needed for entities missing from hass.entities, such as disabled ones.
 * @param {HomeAssistant} hass The Home Assistant object
 * @returns {boolean} Whether the whole entity registry has been fetched
 */
function loadEntityRegistry(hass: HomeAssistant) {
	const s = state;
	if (s.loaded == undefined) {
		const requestedAt = s.events;
		// TODO: use the config_entry_ids filter of config/entity_registry/list once https://github.com/home-assistant/core/pull/197548 is released
		const reply = hass.connection.sendMessagePromise<EntityRegistryEntry[]>({
			type: 'config/entity_registry/list',
		});
		s.loaded = false;
		Promise.resolve(reply).then(
			(entities) => {
				for (const entity of entities) {
					setConfigEntryId(
						s,
						requestedAt,
						entity.entity_id,
						entity.config_entry_id ?? null,
					);
				}
				s.loaded = true;
			},
			// Not requested again until reconnecting to Home Assistant
			() => {},
		);
	}
	return s.loaded;
}

function groupByConfigEntry(
	configEntryIds: [string, string | null | undefined][],
) {
	const entityIds: Record<string, string[]> = {};
	for (const [entityId, configEntryId] of configEntryIds) {
		if (configEntryId) {
			(entityIds[configEntryId] ??= []).push(entityId);
		}
	}
	return entityIds;
}

/**
 * Get the entity IDs of each config entry, fetching the whole entity registry on first use.
 * Until it arrives, only has the entities whose device tells their config entry.
 * @param {HomeAssistant} hass The Home Assistant object
 */
export function getConfigEntryId2EntityIds(hass: HomeAssistant) {
	if (!loadEntityRegistry(hass)) {
		return groupByConfigEntry(
			Object.keys(hass.entities ?? {}).map((entityId) => [
				entityId,
				getDeviceConfigEntryId(hass, entityId),
			]),
		);
	}
	return (state.entityIds ??= groupByConfigEntry(
		Object.entries(state.configEntryIds),
	));
}

/**
 * window.haNunjucks.entityRegistry, kept for code that reads it, such as universal-remote-card
 */
export const entityRegistry = {
	// Older ha-nunjucks copies call it after registry events, this one updates itself
	fetchRegistry() {},
	get entityId2ConfigEntryId() {
		loadEntityRegistry(window.haNunjucks.hass);
		return state.configEntryIds;
	},
	get configEntryId2EntityIds() {
		return getConfigEntryId2EntityIds(window.haNunjucks.hass);
	},
};

/**
 * Keep the fetched entity registry entries up to date
 * @param {{ data: EntityRegistryUpdate }} event The entity_registry_updated event
 */
export function handleEntityRegistryUpdate({
	data,
}: {
	data: EntityRegistryUpdate;
}) {
	const { action, entity_id, old_entity_id, changes } = data;
	const { configEntryIds } = state;
	const lookedUp =
		state.loaded != undefined ||
		entity_id in configEntryIds ||
		(!!old_entity_id && old_entity_id in configEntryIds);
	const forget = (entityId: string) => {
		delete configEntryIds[entityId];
		state.changedAt[entityId] = state.events;
		state.entityIds = undefined;
	};

	state.events++;
	if (old_entity_id) {
		forget(old_entity_id);
	}
	if (action == 'remove') {
		forget(entity_id);
	} else if (
		lookedUp &&
		(action == 'create' ||
			old_entity_id ||
			'config_entry_id' in (changes ?? {}))
	) {
		state.changedAt[entity_id] = state.events;
		fetchConfigEntryId(entity_id);
	}
}

export function is_hidden_entity(hass: HomeAssistant, entity_id: string) {
	try {
		return hass.entities[entity_id].hidden ?? false;
	} catch {
		return false;
	}
}
