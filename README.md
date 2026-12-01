# CakeFlow

> A full-stack bakery operations management platform that helps small bakeries manage custom cake orders, daily production, payments, and customer pickups in one centralized workspace.

**Partner:** Bainbridge Bakery, Bronx, NY · **Partner's role:** owner
**Team:** Mohammed Chowdhury and Mahdi Chowdhury· **Course:** CMP 464/343 Product 2 · **Last updated:** December 1, 2026
**Live demo:**

---

## 1. About the Partner

*Bainbridge Bakery is a family-run neighborhood bakery located in the Bronx, New York. The business specializes in custom cakes, pastries, and other baked goods, primarily serving local residents and families purchasing cakes for birthdays, celebrations, and special occasions.*

*The bakery has an existing website that showcases its cake designs and products but does not provide online ordering functionality.*

*CakeFlow is designed to help the bakery streamline its daily operations by centralizing custom cake orders, organizing production schedules, tracking payments, and managing customer pickups. The proposed solution aims to reduce administrative work, minimize order-related mistakes, and improve operational efficiency while preserving the bakery's personalized customer service.*

---

## 2. Discovery Log

*One entry per conversation. Use the notes template from the Discovery Guide.*

### Conversation #1 · Nov 18 · in person · with owner
- **Their goals:** Keep custom cake orders organized, ensure cakes are ready on time, and continue providing personalized service to local customers without making daily operations more complicated.
- **How the work happens today:** Customers order cakes over the phone or in person. Staff collects the cake details, price, and pickup date on paper and then uses Excel to document everything later in the day.
- **Pain points** (how often · what it costs): Keeping track of multiple orders, last-minute changes, and customer requirements can be difficult, especially on busy days.
- **Tools they use now:** Excel, phone calls, and a notebook.
- **What they've tried / wish existed:** A simple system to keep all customer and order information in one place.
- **Best quote:** "I kind of need something to keep track of everything in an easier way."

### Conversation #2 · Nov 30 · Phone . With owner

**Purpose:** Follow up and discuss the proposed solution, CakeFlow.

**What we discussed:** A centralized dashboard for managing custom cake orders, daily production, payment status, and upcoming pickups.

**Proposed solution:** Allow staff to enter and update orders directly instead of switching between a notebook and Excel.

**Feedback:** The owner liked the proposed idea and felt that having everything in one place would help keep daily operations organized.

**Next steps:** Build a simple, user-friendly system based on the proposed features.

---

## 3. Workflow Map (today)

*Show how the work happens now, step by step. Mark 🔴 slow · 🔁 repetitive · ❌ error-prone · 🕳️ falls through the cracks. Use a Mermaid diagram or a photo.*

```mermaid
flowchart TD
    A["Customer orders by phone or in person"] --> B["Staff writes order details in notebook"]
    B --> C["Staff transfers order details to Excel 🔴 🔁"]
    C --> D["Staff reviews upcoming orders and pickup dates 🔴"]
    D --> E["Staff prepares cakes based on order details ❌"]
    E --> F["Staff checks payment and pickup details 🔁 ❌"]
    F --> G["Customer picks up cake"]
    G --> H["Staff records order completion 🕳️"]
```

---

## 4. Problem Statement

> **When** multiple custom cake orders come in, especially on busy days, **Bainbridge Bakery struggles to** keep track of order details, production schedules, payments, and pickup dates. This can cost staff extra time and create unnecessary confusion, **which costs them** an estimated 20–30 minutes a day entering order details into Excel, double-checking information, and keeping track of last-minute changes, especially on busy days. **This happens because** order information is assumed to be spread between handwritten notes and Excel. **Right now they** write down orders in a notebook and transfer them to Excel later in the day, **but** this creates extra work and makes it difficult to keep track of order changes, payment status, and upcoming pickups.

**They'll know this is solved when:** Staff can record order information once, easily keep track of upcoming orders, know which cakes need to be prepared, and check payment and pickup status without going through multiple records.

*Check: written about your partner, not you. Facts come from your discovery notes. No solution words (app, website, platform, dashboard, AI, automate…).*

---

## 5. Existing vs Desired Solutions

| Area | Today (existing) | Desired | Gap |
|---|---|---|---|
| Order management | Notebook and Excel | Enter and manage orders in one place | Duplicate data entry and scattered information |
| Production | Manually checking upcoming orders | Clear view of what needs to be prepared | Difficult to prioritize orders |
| Pickup management | Manually checking pickup dates and times | Organized daily pickup schedule | Risk of overlooking pickups |
| Payment tracking | Manually recording and checking payments | Easily view deposits and remaining balances | Easily view deposits and remaining balances |

**Solution type:** Custom web application with basic automation.

**Why does this fit your partner?** A small, centralized system would help the bakery manage its daily operations without changing how it takes orders or communicates with customers. It would reduce manual work and make important information easier to access.

---

## 6. Features & Benefits

| Feature (what it does) | Benefit for the partner | MVP or Later? |
|---|---|---|
| Order management — Create, edit, search, and track orders, including deposits and remaining balances | Keeps all order and payment information in one place | MVP |
| Production and pickup management — Track cake preparation, readiness, and pickup schedules | Helps staff prioritize orders and meet deadlines | MVP |
| Overview dashboard — Displays daily orders, outstanding balances, upcoming pickups, and overdue orders | Gives staff a quick overview of daily operations | MVP |
| Automated customer reminders | Reduces manual communication and potential no-shows | Later |
| Online cake request form | Allows customers to submit custom cake requests remotely | Later |
| Sales and order analytics | Helps the owner understand business trends | Later |

**MVP (2–3 features):**
- Order management with payment tracking.
- Production and pickup management.
- Centralized dashboard with overdue order alerts.

**Later:** Online cake requests, automated customer reminders, and business analytics.

**Not doing:** Online payment processing, delivery management, inventory management, or AI-powered cake customization.

---

## 7. Tech Stack & Architecture

### Surface
- **Surface:** Web application.
- **Why:** *Bakery staff can access CakeFlow from a computer, tablet, or phone through a web browser without installing any additional software.*

### Stack

| Piece | Choice | Why |
|---|---|---|
| Front end / interface | Next.js, React, TypeScript, Tailwind CSS, shadcn/ui | Build a clean, responsive, and easy-to-use interface. |
| Back end / automation logic | Next.js API Routes, TypeScript, Zod | Handle requests, validate data, manage order statuses, and detect overdue orders. |
| Data | Supabase (PostgreSQL) | Store customer information, orders, payment records, and production statuses. |
| Outside services / APIs | Supabase Auth | Provide secure staff login and access control. |
| Hosting / where it runs | Vercel | Simplify deployment and make the application accessible online. |

### Architecture

*Show how a trigger or request flows through the system.*

```mermaid
flowchart TD
    A["Bakery Staff"] --> B["Frontend: Next.js / React"]
    B <--> C["Backend: Next.js API Routes"]
    C <--> D[("Database: Supabase PostgreSQL")]
    C --> E["Validate Data and Apply Business Rules"]
    E --> F["Calculate Balances and Detect Overdue Orders"]
    F --> B
    C <--> G["Supabase Auth"]
```

---

## 8. Solution Brief (for your partner)

*One page, written in **plain language**: no tech jargon. You should be able to hand this to your partner.*

**The problem we heard:** [1–2 sentences, in their words]

**What we're building:** [1–2 sentences]

**How it will help:** [time saved, money saved, fewer mistakes]

**What you'll need to do:** [e.g. "fill out a form when a customer books" / "nothing, it runs automatically"]

**What it won't do (yet):** [scope limits]

---

## 9. Demo

*Screenshots, a GIF, a video (under 2 min), or a live link. For automations, show the whole flow from trigger to result.*

![Screenshot](screenshot.png)

---

## 10. Partner Feedback

**Date and format:** [in person / video call]
- "Quote 1"
- "Quote 2"

**What worked:**
**What didn't / was confusing:**
**What they'd want next:**

---

## 11. Team *(pairs only)*

| Teammate | What I did (discovery, features, files) |
|---|---|
|  |  |

---

## 12. What We Learned

*What you didn't know at first, how you figured it out (which tools, tutorials and AI), where the AI got it wrong, and what you'd do differently.*
