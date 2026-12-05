# Development Rules & Best Practices

---

## 1. Use Reusable Components
Always use existing reusable components such as DataTable, SharedUI (Container, Section, Heading, Card, Button, Badge), and layout templates instead of recreating similar structures. This keeps the UI consistent and reduces duplicated code.

## 2. Avoid Large Files
Do not create overly large files. Break functionality into smaller files, modules, and folders. Follow the decomposition pattern used in `views/dashboard/home/` and `views/dashboard/profile/`: constants → components → dialogs → slim main component.

## 3. Avoid Unnecessary Large Comments
Do not add long explanatory comments for obvious code. Keep comments short and meaningful, only where clarification is required.

## 4. Follow Consistent Naming Conventions
Use consistent naming for files, functions, variables, and components.

Examples:
- `UserController`
- `getUserList()`
- `userService.ts`
- `ProfileCard.tsx`

## 5. Separate Business Logic from UI
Keep business logic, API calls, and data processing separate from UI components. Use the `services/` folder for API clients and the `utils/` folder for shared helpers.

## 6. Use Environment Variables
Do not hardcode credentials, API keys, or environment-specific values. Store them in `.env.local` (Vite exposes via `import.meta.env`).

## 7. Follow Folder Structure Standards
Organize files properly using clear folder structures:
- `components/` — Reusable UI components
- `views/` — Page-level components (organized by section: landing, dashboard, auth, admin)
- `services/` — API clients and external integrations
- `utils/` — Shared helper functions
- `styles/` — Global CSS
- `types.ts` — Shared TypeScript interfaces

For complex views, decompose into subfolders:
```
views/dashboard/orders/
  constants.ts      — Style tokens, config, helpers
  types.ts          — TypeScript interfaces
  data.ts           — Mock data generation
  components/       — UI sections (OrderColumns, StatusBadge, TagChips, etc.)
  dialogs/          — Modals and overlays (OrderDetailModal, CreateOrderModal, etc.)
  filters/          — Filter panels (AdvancedFilters, BulkActionsBar, etc.)
  OrdersView.tsx    — Slim main component (state + composition, ~375 lines)

views/dashboard/drivers/
  components/       — DriverIcons, DriverHelpers, DriverColumns
  dialogs/          — DriverDetailModal, AddDriverModal, AssignmentRulesModal
  (DriversView.tsx lives at views/dashboard/DriversView.tsx, ~317 lines)
```

Target: main view files should be under 400 lines — only state management, handlers, and component composition.

## 8. Avoid Code Duplication
If the same logic appears more than once, convert it into a helper function, service, or reusable component.

## 9. Handle Errors Properly
Always implement proper error handling and validation for API calls, forms, and critical logic. Use try/catch with user-friendly error messages.

## 10. Keep Functions Small and Focused
Each function should have one clear responsibility and remain concise.

## 11. Use Version Control Properly
Commit changes frequently with clear commit messages describing what was changed and why.

## 12. Write Maintainable Code
Code should be written in a way that another developer can easily understand and modify it later.

## 13. Follow Security Best Practices
Validate inputs, sanitize outputs, and avoid exposing sensitive data. Never commit `.env` files or API keys.

## 14. Optimize Performance
Avoid unnecessary re-renders, large queries, or inefficient loops. Use `useMemo` and `useCallback` where applicable. Keep bundle size in check.

## 15. Maintain Clean Code Formatting
Use consistent formatting rules. TypeScript strict mode is enabled. Use Tailwind CSS v4 utility classes (not v3 — e.g., `bg-linear-to-br` not `bg-gradient-to-br`).

## 16. Multi-Tenant Awareness
Every API request from the frontend must include tenant context via the `X-Tenant-Domain` header when on a tenant subdomain. Use `detectDomain()` from `services/tenant.ts` to determine context.

## 17. Dark Mode Compatibility
When adding new dashboard UI, use standard Tailwind gray/color classes that are covered by the dark mode overrides in `styles/app.css`. Avoid hardcoded colors that bypass the override system.

## 18. Component-Based React Code
From now on, whenever working on any React code, make it component-based so components can be reused and individual files stay smaller. Before adding more JSX to an existing view, ask whether the new chunk could live as its own component under `components/` (shared) or a sibling `components/` subfolder next to the view (view-specific). Favor many small, focused components over one large file, even when the pieces are only used once — it makes the next reuse trivial and keeps each file easy to read.
