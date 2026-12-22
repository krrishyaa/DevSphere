# DevSphere interview walkthrough

## The problem

DevSphere gives an individual developer a single workspace for projects, tasks, activity and progress. The dashboard uses saved records and recorded events, so an empty workspace stays empty until work is added.

## Architecture

The React and TypeScript client calls a FastAPI backend. Routes delegate to services and repositories, with SQLAlchemy handling PostgreSQL persistence and Alembic tracking schema changes. Supabase supplies user identity. Optional GitHub and Gemini integrations sit behind backend adapters.

The dashboard calculates project completion from task counts. A grouped query obtains counts for the displayed projects in one round trip. The focus queue ranks overdue tasks first, followed by tasks due today, then priority and due date. Archived project work and completed tasks are excluded.

## Five-minute demo

1. Sign in and create a project with a target date and technology stack.
2. Add tasks with different priorities and due dates. Show how the focus queue orders them.
3. Complete a task and show the updated project progress and activity timeline.
4. Open analytics and export a report using the records you just created.
5. If an integration is configured, demonstrate it separately. The core workflow works without it.

## Design decisions

- PostgreSQL supports relational constraints and transactions across projects and tasks. Alembic makes schema changes repeatable.
- The service and repository split keeps request handling separate from persistence and makes focused tests practical.
- The focus queue uses deterministic ordering so equal-priority items remain stable across refreshes. Due-today ranking uses the server’s UTC date.
- Automated backend tests use isolated SQLite databases. PostgreSQL migration and runtime checks are separate validation steps.

## Resume description

Built DevSphere, a full-stack developer workspace using React, TypeScript, FastAPI, SQLAlchemy and PostgreSQL. Implemented project and task management, activity-based analytics, a priority-ranked focus queue and automated tests.
