# Legacy Button-System (Backup)

Backup vom **2026-06-24** vor der globalen Migration auf shadcn/ui `Button`.

## Enthaltene Dateien

- `Button.tsx` — React-Komponente mit `primary` / `secondary` / … Varianten
- `button-classes.ts` — `buttonClasses()` für `<Link>` / native `<button>`
- `PrimaryButton.tsx` — Alias für `variant="primary"`

## Wiederherstellen

```bash
cp src/components/ui/_backup/legacy-button/Button.tsx src/components/ui/button.tsx
cp src/components/ui/_backup/legacy-button/button-classes.ts src/components/ui/button-classes.ts
cp src/components/ui/_backup/legacy-button/PrimaryButton.tsx src/components/ui/PrimaryButton.tsx
rm -f src/components/ui/shadcn-button.tsx
```

Danach Dev-Server neu starten.

## Neues System

- Kanonisch: `@/components/ui/button` (shadcn, Standard-Variante `outline`)
- Legacy-Namen (`primary`, `secondary`, …) werden weiter gemappt
- `buttonClasses()` nutzt intern `buttonVariants` von shadcn
