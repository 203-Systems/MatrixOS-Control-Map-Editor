import i18n from 'sveltekit-i18n';
import lang from './lang.json';

// Every locale has one JSON file per namespace in its folder.
const namespaces = [
    'editor',
    'editor_state',
    'setting',
    'midi',
    'layer',
    'keyboard',
    'gamepad',
    'multi',
    'module',
];

const localeFolders: { [locale: string]: string } = {
    'en': 'en',
    'de': 'de',
    'zh-CN': 'zh-cn',
};

const files = import.meta.glob('./*/*.json');

/** @type {import('sveltekit-i18n').Config} */
export const config = {
    translations: {
        "en": { lang },
        "de": { lang },
        "zh-CN": { lang },
    },
    loaders: Object.entries(localeFolders).flatMap(([locale, folder]) =>
        namespaces.map((key) => ({
            locale,
            key,
            loader: async () => ((await files[`./${folder}/${key}.json`]()) as any).default,
        }))
    ),
};

export const { t, loading, locales, locale, loadTranslations } = new i18n(config);

loading.subscribe(($loading) => $loading && console.log('Loading localizations...'));
