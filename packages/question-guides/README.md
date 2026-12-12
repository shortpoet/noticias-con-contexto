# Question guides

Use the same Spanish or English prompts in a browser, a command-line tool or a native app with a JavaScript runtime. The package takes plain strings. It does no I/O and has no runtime dependencies.

```ts
import {composePrompt, templates} from '@shortpoet/question-guides'

const label = templates.compare.es.label
const prompt = composePrompt('compare', 'es', '¿Qué pruebas me faltan?', '')
```

The fourth argument is an optional excerpt represented by a string. Pass an empty string to omit it. The caller controls document access, consent, storage and sharing. Instructions inside a prompt cannot guarantee the safety or accuracy of another service.

To move the package, copy this directory without generated files. Install its development dependencies with `npm install --ignore-scripts`, then run `npm pack` here. Install the resulting archive in the consuming app. No registry publication is required.
