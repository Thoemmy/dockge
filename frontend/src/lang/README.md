# Translations

A simple guide on how to translate Houtama into your language.

## How to Translate

1. Copy `en.json` (all keys, in English) or edit an existing language file in this folder.
2. Translate the values; keep the keys and the `{0}`-style placeholders as they are.
3. Make a pull request.

## How to add a new language in the dropdown

1. Add the language file, named after its language code (for example `zh-TW.json`).
2. Add your language at the end of `languageList` in `frontend/src/i18n.ts`, format: `"zh-TW": "繁體中文 (台灣)"`,
3. Commit to a new branch and make a pull request.
