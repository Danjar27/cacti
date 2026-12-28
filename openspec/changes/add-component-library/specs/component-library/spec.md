## ADDED Requirements

### Requirement: Every component is documented
Every exported React component under `frontend/` that draws interface of its own SHALL have a stories file beside it and a documentation page in Storybook that says what it is for and lists its props. The entry point and wrappers that only mount another component are exempt, and each exemption SHALL be listed by name.

#### Scenario: Browsing a component
- **WHEN** a developer opens a component's documentation page
- **THEN** it shows the component's purpose, its props and its variants

#### Scenario: A component without stories
- **WHEN** a component is added without a stories file and is not a listed exemption
- **THEN** `bun run validate` fails and names the file

### Requirement: Every variant has a story
Each visually or behaviourally distinct state a component can be put in through its props or its data SHALL have its own named story, including its empty, loading, error and disabled states where it has them.

#### Scenario: A state chosen by a prop
- **WHEN** a component draws differently for different values of a prop
- **THEN** each of those appearances has a named story

#### Scenario: A state chosen by data
- **WHEN** a component reads from the backend and draws an empty or failed result differently
- **THEN** a story shows each, without changing any code

### Requirement: Stories run without a repository
Stories SHALL render with sample data in place of the backend, and SHALL NOT read or change any repository, file or setting outside the browser.

#### Scenario: Opening a data-driven component
- **WHEN** a developer opens the story of a component that reads from the backend
- **THEN** it renders with sample data and no dev bridge is running

#### Scenario: Acting in a story
- **WHEN** the developer triggers a write, such as staging or deleting, in a story
- **THEN** nothing outside the browser changes

### Requirement: Stories follow the app's themes
The library SHALL offer every theme the app ships, in light and dark.

#### Scenario: Switching theme
- **WHEN** the developer picks a theme and mode in the Storybook toolbar
- **THEN** the current story is drawn with it
