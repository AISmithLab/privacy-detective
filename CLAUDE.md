# Development Rules

## Deployment
- **Never deploy to Vercel.** Do not run `vercel`, `vercel deploy`, or any equivalent command, and do not suggest deploying through the Vercel CLI or dashboard.

## Testing
- After implementing or changing behavior, add or update the relevant unit tests in the same change.
- Run the test suite (`npm test`) and confirm all tests pass before considering the work complete.

## Code Hygiene
- After adding a new feature, run `/code-review` to catch correctness issues and unnecessary complexity in the change before wrapping up.
