# Architecture content

Sections and lectures of *Software Architecture & Design of Modern Large Scale Systems* (Udemy, Michael Pogrebinsky),
read by `services/architecture-lab-service`.

```text
content-architecture/<section-id>/
  section.yml                      # course, title, notes page, lecture list
  <lecture-id>/
    quiz.yml                       # optional, multiple choice
    task-<nn>-<slug>.yml           # zero or more practical tasks
```

Lectures are numbered in course order. The course's own "- Quiz" items are not lectures: add them later as
`quiz.yml` in the lecture they follow. The app loads everything at startup and refuses to start on a malformed file
(the error names the file). `mvn test` also proves that every task's reference answers pass its own check and that an
empty submission does not.

## quiz.yml

```yaml
questions:
  - id: q1
    prompt: Markdown text
    options: ["first", "second", "third"]
    answer: 1                  # 0-based index; checked on the server, never sent to the browser
    explanation: Shown after answering (Markdown). Name the trade-off.
```

## task-*.yml

Common fields:

```yaml
id: short-slug                 # unique within the lecture
title: Shown in the lists
kind: calc | classify | checklist | graph
difficulty: easy | medium | hard      # default medium
statement: |                   # Markdown, shown above the form; never put the answer here
  ...
hints: ["first hint", "second hint"]  # revealed one at a time
explanation: |                 # shown with the solution (Markdown)
  Why the answer is what it is.
```

### kind: calc (numbers the learner computes)

```yaml
parts:
  - {id: p1, label: "99.9% availability", unit: minutes per year, answer: 525.6, tolerance: 0.01}
```

`tolerance` is relative (0.01 = 1 %, the default); when the answer is 0 it is absolute. The learner may type `1500`,
`1 500`, `1.5` or `1,5`. The feedback says "Too high" or "Too low", never the expected value.

### kind: classify (put each item in the right category)

```yaml
categories: ["Functional requirement", "Quality attribute", "Constraint"]
items:
  - {id: i1, text: "Users can upload a profile photo", category: "Functional requirement"}
```

Every item needs a `category` from `categories`; all items must be right to pass.

### kind: checklist (self-assessed, for open design work)

```yaml
passMark: 3                    # how many items must be ticked; default: all
items:
  - {id: c1, text: "List endpoints are paginated"}
```

Use it when the learner designs something on paper (an API, a diagram) and reviews it against a rubric. It records an
honest self-check; nothing is verified.

### kind: graph (build a component diagram)

The learner adds components from a palette, connects them (traffic flows from to), and the server checks the diagram
against your rules. Feedback shows which rules failed and, for structural rules, which of the learner's own
components is the problem; it never shows the reference design.

```yaml
components:                    # the palette; at least 2
  - {id: client, label: Client}
  - {id: lb, label: Load balancer}
  - {id: app, label: App server}
  - {id: db, label: Database}
rules:                         # all must hold; every rule needs a description (shown to the learner)
  - {type: has, component: app, min: 2, description: "At least two app servers"}
  - {type: edge, from: client, to: lb, description: "Clients talk to a load balancer"}
  - {type: no-spof, from: client, to: db, ignore: [client, db], description: "No single failure ..."}
solution:                      # reference diagram, required; the test makes it satisfy every rule
  nodes: [{id: n1, type: client}, {id: n2, type: lb}]
  edges: [{from: n1, to: n2}]
```

| Rule type | Fields | Holds when |
| --- | --- | --- |
| `has` | `component`, `min` (default 1), `max` (default unlimited) | the number of nodes of that component is within the range |
| `edge` | `from`, `to` | some node of `from` connects directly to some node of `to` |
| `no-edge` | `from`, `to` | no node of `from` connects directly to a node of `to` |
| `every-incoming` | `component`, `from` | at least one `component` node exists and each has an incoming connection from a `from` node |
| `every-outgoing` | `component`, `to` | at least one `component` node exists and each has an outgoing connection to a `to` node |
| `reachable` | `from`, `to` | every `from` node reaches some `to` node by following connections |
| `no-spof` | `from`, `to`, `ignore` (components never removed) | `reachable` still holds after removing any single node whose component is not in `ignore` |

All component ids in rules and `ignore` must exist in `components`. Write rules so that an empty diagram fails (use at
least one `has`, `edge` or `every-*` rule): the content test requires it.

## YAML pitfalls (the loader is YAML 1.1)

- Quote `"on"`, `"off"`, `"yes"`, `"no"`, `"true"`, `"false"` when they are values: unquoted they become booleans.
- A plain scalar cannot contain `: ` (colon and space) or ` #`; quote it or use a `|` block.
- In flow mappings like `{id: x, text: "..."}` quote any text with `?`, `:` or `,`.

Working examples of each kind are in the `s12-sample-tasks` section (a copy also lives in the service test fixtures). Delete `s12-sample-tasks` once you have real tasks.
