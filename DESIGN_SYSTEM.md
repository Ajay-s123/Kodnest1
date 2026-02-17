# KodNest Premium Build System

## Design Philosophy
Calm, Intentional, Coherent, Confident

This is a serious B2C product company design system. Not flashy, not loud, not playful.

## Core Principles

### Visual Language
- No gradients
- No glassmorphism
- No neon colors
- No animation noise
- Maximum 4 colors across entire system

### Color System
- **Background**: #F7F6F3 (off-white)
- **Primary Text**: #111111
- **Accent**: #8B0000 (deep red)
- **Success**: #4A6741 (muted green)
- **Warning**: #B8860B (muted amber)

### Typography
- **Headings**: Georgia serif, large, confident, generous spacing
- **Body**: System sans-serif, 16–18px, line-height 1.6–1.8
- **Text blocks**: Maximum 720px width
- No decorative fonts, no random sizes

### Spacing System
Use only these values:
- 8px (xs)
- 16px (sm)
- 24px (md)
- 40px (lg)
- 64px (xl)

Never use random spacing like 13px, 27px, etc.

## Global Layout Structure

Every page follows this structure:
1. **Top Bar** - Project name, progress, status
2. **Context Header** - Large headline, 1-line subtext
3. **Workspace** - Primary (70%) + Secondary Panel (30%)
4. **Proof Footer** - Persistent checklist

### Top Bar
- Left: Project name
- Center: Progress indicator (Step X / Y)
- Right: Status badge (Not Started / In Progress / Shipped)

### Context Header
- Large serif headline
- 1-line subtext
- Clear purpose
- No hype language

### Workspace
**Primary (70% width)**
- Main product interaction
- Clean cards
- Predictable components
- No crowding

**Secondary Panel (30% width)**
- Step explanation (short)
- Copyable prompt box
- Action buttons
- Calm styling

### Proof Footer
Checklist style:
- □ UI Built
- □ Logic Working
- □ Test Passed
- □ Deployed

Each checkbox requires user proof input.

## Component Rules

### Buttons
- **Primary**: Solid deep red background
- **Secondary**: Outlined with border
- Same hover effect everywhere
- Same border radius everywhere

### Inputs
- Clean borders
- No heavy shadows
- Clear focus state (accent color border)

### Cards
- Subtle border
- No drop shadows
- Balanced padding

## Interaction Rules
- Transitions: 150–200ms
- Easing: ease-in-out
- No bounce effects
- No parallax

## Error & Empty States

### Errors
- Explain what went wrong
- Provide how to fix
- Never blame user

### Empty States
- Provide next action
- Never feel dead

## Design Consistency
Everything must feel like one mind designed it. No visual drift between pages or components.
