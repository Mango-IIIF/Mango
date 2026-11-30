# Viewer configuration

Configuration controls which tools are offered, the initial view, language,
theme and rendering libraries.

## Supply configuration

In static HTML, `config` is a JSON string. Use single quotes around the attribute
so the JSON can use double quotes:

```html
<mango-viewer
  manifest-id="https://example.org/iiif/manifest.json"
  config='{"theme":"light","language":"cy","showSearch":false}'
></mango-viewer>
```

In JavaScript and frameworks that support custom-element properties, pass an
object:

```js
viewer.config = {
  theme: "light",
  language: "cy",
  showSearch: false,
};
```

The `theme` and `language` settings are part of `config`; they are not separate
custom-element attributes.

## Common institutional configuration

This example opens metadata by default, allows search when the manifest exposes
a search service, and hides annotation authoring and specialist image tools:

```js
const config = {
  language: "en",
  theme: "light",
  showThumbnails: true,
  showMetadata: true,
  showSearch: true,
  showAnnotations: false,
  showTools: false,
  showLayers: false,
  showSettings: true,
  sidebar: {
    enabled: true,
    open: true,
    activePanel: "metadata",
    position: "left",
  },
  osd: {
    showNavigator: false,
    showRotationControl: true,
    clickToZoomEnabled: true,
  },
};
```

Some controls only appear when the current resource supports them. For example,
the search panel requires a discoverable IIIF Content Search service, and the
layers panel requires multiple renderable media sources.

## General options

| Option            | Type      | Effect                                                                                   |
| ----------------- | --------- | ---------------------------------------------------------------------------------------- |
| `language`        | `string`  | Preferred UI and metadata language. Falls back to the browser language and then English. |
| `theme`           | `string`  | Starting theme: `dark`, `light`, `sepia`, `midnight` or `ringo`; see `setTheme()`.       |
| `showThumbnails`  | `boolean` | Allows the gallery/thumbnail navigation when multiple image canvases exist.              |
| `showMetadata`    | `boolean` | Allows the metadata panel.                                                               |
| `showCollection`  | `boolean` | Allows the Collection panel when `manifest-id` is a Collection (`viewer` mode only).     |
| `showSearch`      | `boolean` | Allows search when a compatible service is available.                                    |
| `showAnnotations` | `boolean` | Allows the annotations panel when annotations exist.                                     |
| `showTools`       | `boolean` | Allows image adjustment and rotation tools.                                              |
| `showLayers`      | `boolean` | Allows media/layer opacity controls when layers are available.                           |
| `showSettings`    | `boolean` | Allows viewer settings and layout controls.                                              |

An option set to `false` removes access to that feature; it does not change the
source IIIF resource.

## Sidebar

```js
sidebar: {
  enabled: true,
  open: true,
  activePanel: 'metadata',
  position: 'left',
}
```

| Option        | Values                                                                         | Effect                                                                                   |
| ------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `enabled`     | `boolean`                                                                      | Enables the sidebar and its controls.                                                    |
| `open`        | `boolean`                                                                      | Opens the selected panel initially.                                                      |
| `activePanel` | `metadata`, `search`, `annotations`, `tools`, `contents`, `settings`, `layers`, `thumbnails` | Selects the initial panel; `thumbnails` needs `thumbnails.position: 'sidebar'`. Availability still depends on the resource and other options. |
| `position`    | `left`, `right`                                                                | Places the sidebar on the selected side.                                                 |

## Thumbnails

```js
thumbnails: {
  position: 'below',
}
```

| Option     | Values             | Effect                                                                                                         |
| ---------- | ------------------ | -------------------------------------------------------------------------------------------------------------- |
| `position` | `below`, `sidebar` | `below` (default) shows a strip of page thumbnails under the viewer controls; `sidebar` shows them as a panel. |

The gallery button in the sidebar opens and closes them either way; `showThumbnails: false` removes them.

The viewer controls (page, zoom, rotate and home) sit in a bar under the viewer; the **Controls** button in the sidebar shows and hides them.

## Initial canvas and view

```js
{
  initialCanvasIndex: 0,
  initialLayoutMode: 'single',
  initialRotation: 0,
  initialViewBox: { x: 100, y: 200, w: 1200, h: 900 },
}
```

- `initialCanvasIndex` is zero-based.
- `initialLayoutMode` accepts `single`, `two-page`, `continuous`, or `gallery`.
- `initialRotation` is expressed in degrees.
- `initialViewBox` uses image pixel coordinates.

If no layout is configured, Mango can derive an initial layout from IIIF
`viewingHint` or `behavior` values such as `paged` and `continuous`.

## OpenSeadragon image options

```js
{
  osd: {
    preserveViewport: false,
    showNavigator: true,
    showRotationControl: true,
    clickToZoomEnabled: true,
  },
  osdConfig: {
    animationTime: 0.8,
    gestureSettingsMouse: { scrollToZoom: true },
  },
}
```

`osd` contains Mango's supported convenience settings. `osdConfig` passes
additional options to OpenSeadragon. Mango manages the target element and tile
sources, so host-supplied values for those fields are ignored.

## PDF, 3D, and audio/video options

```js
{
  pdf: { page: 1 },
  modelConfig: {
    'interaction-prompt': 'none',
    'shadow-intensity': '1',
  },
  av: {
    controls: {
      captions: true,
      playbackRate: true,
      fullscreen: true,
    },
  },
}
```

- `pdf.page` is one-based.
- `modelConfig` is passed as properties/attributes to the underlying
  `@google/model-viewer` element.
- `av` is passed to `@mango-iiif/av` and can configure its player, controls,
  transcript, request, and playback behaviour.

Test raw `osdConfig`, `modelConfig`, and `av` values against the versions bundled
with the Mango release you deploy.

### Audio/video configuration

Common `av` options include:

| Group        | Options                                                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `controls`   | `navigation`, `autoAdvance`, `seek`, `volume`, `captions`, `playbackRate`, `pictureInPicture`, `fullscreen`, `sourceSelector`, `download`, `skipSeconds` |
| `panels`     | `chapters`, `transcript`, `annotations`, `metadata`, `supplementalFiles`                                                                                 |
| `transcript` | `autoScroll`, `search`, `download`, `showNotes`, `showMetadata`, `showSearchMarkers`                                                                     |
| `audioArt`   | Optional `title` and timed transcript `captions` (`context`, `line`, or `false`) for audio |
| `resume`     | `enabled`, `maxItems`, `ttlDays`, and `prompt`                                                                                                           |

Top-level options include `preferredLanguages`, `autoAdvance`, `repeat`,
`startCanvasId`, `startTime`, `activePanel`, `withCredentials`,
`playbackRates`, and translated `strings`.

Advanced integrations can provide `fetch`, `requestInit`, `resolveRequest`, and
`annotationAdapter`. Because these contain functions or browser objects, assign
the configuration through the JavaScript `config` property rather than an HTML
JSON attribute:

```js
viewer.config = {
  av: {
    preferredLanguages: ["cy", "en"],
    transcript: { autoScroll: true, search: true },
    resolveRequest: async (url, context) => {
      return authorizeMediaUrl(url, context.canvas.authServices);
    },
  },
};
```

These hooks let the host application apply its own access policy; they do not
make Mango a complete IIIF Authentication client.

### Standalone audio/video player (`mode="av"`)

For an embed that only ever shows audio or video, use `mode="av"`. The AV
layout is drawn from the first paint, so the page does not flash the full
viewer chrome while the manifest loads. AV options go at the top level of
`config`, next to the general options, without an `av` wrapper:

```html
<mango-viewer
  mode="av"
  manifest-id="https://example.org/iiif/item/manifest"
  config='{
    "theme": "light",
    "header": { "showBrand": false, "showTitle": false },
    "layout": "stacked",
    "panels": { "chapters": true, "metadata": false },
    "showAudioArtwork": false,
    "height": "auto",
    "maxPanelHeight": "480px"
  }'
></mango-viewer>
```

- `layout` is `stacked` (the default in this mode) or `split`. `sidebar` is
  not available.
- Any key that is not a general viewer option is passed to the AV player, so
  every option in the table above works at the top level.
- A nested `av` object is still accepted. Where a key appears in both places,
  the top-level value wins.

## TypeScript source of truth

The complete public type is `ViewerConfig`, exported from
`@mango-iiif/iiif-viewer`. TypeScript consumers should use that type so new
options and validation errors are visible during upgrades.
