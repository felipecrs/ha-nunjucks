import { HassEntity } from 'home-assistant-js-websocket';
import { Environment } from 'nunjucks';
import { HomeAssistant } from '../interfaces/hass';
import {
	ConfigEntry,
	LabelRegistryEntry,
	RepairsIssue,
} from '../interfaces/registries';

export {};

interface RegistryConfig {
	updateEvent: string;
	fetchRegistry: CallableFunction;
	timeout?: NodeJS.Timeout;
}

export interface IHaNunjucks {
	renderTemplate: (
		hass: HomeAssistant,
		str: string,
		context: object,
		validate: boolean = true,
	) => string | boolean;

	version: string;
	env: Environment;
	hass: HomeAssistant;
	states: Record<string, Record<string, HassEntity>>;

	labelRegistry: RegistryConfig & {
		labelId: Record<string, LabelRegistryEntry>;
		name2LabelId: Record<string, string>;
	};
	entityRegistry: {
		// null if the entity has no config entry, undefined while it is being fetched
		entityId2ConfigEntryId: Record<string, string | null | undefined>;
		// undefined until fetchEntityRegistry is called, false while it is loading
		loaded?: boolean;
	};
	repairsIssues: RegistryConfig & {
		issues: Record<string, RepairsIssue>;
	};
	configEntries: {
		entryId: Record<string, ConfigEntry>;
		title2EntryId: Record<string, string[]>;
	};

	numberFormat: Intl.NumberFormat;
	dateFormat: Intl.DateTimeFormat;
	timeFormat: Intl.DateTimeFormat;
	ordinalFormat: Intl.PluralRules;
}

declare global {
	interface Window {
		haNunjucks: IHaNunjucks;
	}
}
