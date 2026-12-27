# council-expr/1

All nodes are JSON objects. Unknown operations and extra fields are refused. `input` is the complete `data` port value. `item` is available inside map/filter bodies. Every output is a bounded JSON value. No ambient context is accessible.

| Operation | Exact fields after `op` | Meaning |
|---|---|---|
| input | none | Current unit's data input |
| item | none | Current element inside map/filter |
| literal | value | Constant JSON value |
| get | from, path | Follow string map keys or nonnegative list indices |
| add / mul | args | Numeric sum/product; booleans refused |
| sum | from | Sum a list of numbers |
| len | from | Length of a list, map or string; zero for other values |
| concat | args | Join strings without separator |
| join | from, separator | Join list of strings |
| lines | from | Split text into lines |
| lower / strip | from | Lowercase / trim whitespace |
| unique | from | Keep first occurrence under canonical value identity |
| sort | from | Stable lexical order of canonical JSON text; not numeric sort |
| contains | args (two) | Membership of second value in first string/list/map |
| eq | args (two) | Eidola canonical value equality |
| gt | args (two) | Numeric greater-than |
| if | test, then, else | Select then only when test is exactly true |
| map / filter | from, body | Apply expression per list item / retain exact-true results |
| object | fields | Create map from named expressions |
| call | unit, input | Invoke an already declared immutable unit ID |

Expressions are trees with explicit immutable unit references. All node references in `call` must already be declared, preventing a draft from referring to itself. All nested calls share the invocation's step counter. The host checks finite numeric results and exact conversion of native integers into the alpha value universe.

Example: sum a supplied list and retain its count.

```json
{
  "op": "object",
  "fields": {
    "sum": {"op": "sum", "from": {"op": "input"}},
    "count": {"op": "len", "from": {"op": "input"}}
  }
}
```

For input `[2,3,5]`, this returns `{"sum":10.0,"count":3}`. Canonical value comparison treats 10 and 10.0 alike.

Declare this through a proposal action:

```json
{
  "type": "propose",
  "name": "Total and count",
  "expression": {
    "op": "object",
    "fields": {
      "sum": {"op": "sum", "from": {"op": "input"}},
      "count": {"op": "len", "from": {"op": "input"}}
    }
  },
  "examples": [
    {"input": [2,3,5], "expected": {"sum":10,"count":3}},
    {"input": [], "expected": {"sum":0,"count":0}}
  ]
}
```

A failed example is kept on the draft and blocks peer endorsement. Invalid definitions or data are refused and the attempted action is kept in the journal. The per-run workshop supports eight draft heads; each can accumulate preserved revisions within the bounded turn count.

## Source representation

`definition()` places the sorted compact expression JSON in an ordinary `host/1` body's `src`, with `lang` equal to `council-expr/1`. It uses the real alpha `unit_id()` function over the `unit/1` envelope. The generic interface is one `any` input and one `any` output. The custom validator supplies a small derived summary (node count, referenced units and empty power set).

This language is an extension host, not a new primitive table silently added to the old oracle. The expression definitions are available in the journal and can be exported with it. To execute them in another head, that host must deliberately implement `council-expr/1` or translate the expression into supported units.
