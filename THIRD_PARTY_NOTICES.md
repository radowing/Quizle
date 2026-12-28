# Third-party notices

The MIT licence in [LICENSE](LICENSE) covers Quizle's own code. These parts come from others and keep their own licences.

## Trivia questions

The files in `questions/` and `bank/` are not covered by the MIT licence.

- **Open Trivia Database** ([opentdb.com](https://opentdb.com)): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `bank/opentdb.json`, and every question in `questions/` marked `"source": "opentdb"` (questions without a `source` field, written before it existed, are from the Open Trivia Database or from the earlier generator).
- **The Trivia API** ([the-trivia-api.com](https://the-trivia-api.com)): [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), non-commercial use only. `bank/the-trivia-api.json`, and every question in `questions/` marked `"source": "tta"`.

## Icons

The `crayon`, `tiles` and `mono` packs in `assets/packs/` are based on [Phosphor Icons](https://phosphoricons.com) (recoloured, and redrawn by hand-drawing code in `crayon`). `fluent` is based on Microsoft's [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (flat style, some colours lightened), with Phosphor's play, share and back icons; `arcade` is a pixel-art version of the same emoji, with play, share and back icons of Quizle's own. Both sets are used under the MIT licence:

```
MIT License

Copyright (c) 2023 Phosphor Icons
Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The `stats` icon in `mono` is Quizle's own.

## Typeface

[Inter](https://rsms.me/inter/) by The Inter Project Authors, in `assets/fonts/`, under the [SIL Open Font License 1.1](assets/fonts/LICENSE).

## Loaded at runtime, not included

- [supabase-js](https://github.com/supabase/supabase-js) (MIT), loaded from jsDelivr.
