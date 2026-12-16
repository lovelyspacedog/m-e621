import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

// Icons: `npm run generate-pwa-assets` (also postinstall); wired in vite.config manifest.

export default defineConfig({
    preset: {
        ...preset,
        transparent: {
            ...preset.transparent,
            favicons: [
                ...preset.transparent.favicons!,
                [64, "favicon.png"]
            ]
        }
    },
    images: [
        'public/favicon.svg',
    ],
    logLevel: 'warn',
})
