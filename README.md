<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:0A0B0A,100:C6F432&height=140&section=header&text=FITPULSE&fontColor=F1F4EE&fontSize=56&fontAlignY=38&desc=Gym%20management%20web%20app%20%E2%80%94%20vanilla%20HTML%20%C2%B7%20CSS%20%C2%B7%20JavaScript&descAlignY=62&descSize=16" alt="FitPulse"/>
</p>

<p align="center">
  <img src="assets/images/logo-mark.png" width="90" alt="FitPulse logo"/>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML-5-E34F26?logo=html5&logoColor=white" alt="HTML5"/>
  <img src="https://img.shields.io/badge/CSS-3-1572B6?logo=css3&logoColor=white" alt="CSS3"/>
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript ES6+"/>
  <img src="https://img.shields.io/badge/Chart.js-4-FF6384?logo=chartdotjs&logoColor=white" alt="Chart.js"/>
  <img src="https://img.shields.io/badge/SweetAlert2-11-7066E0" alt="SweetAlert2"/>
</p>

<p align="center">
  <a href="https://fitpulse-rho-rose.vercel.app">
    <img src="https://img.shields.io/badge/%F0%9F%9A%80%20Live%20demo-fitpulse--rho--rose.vercel.app-C6F432?style=for-the-badge&labelColor=0A0B0A" alt="Live demo"/>
  </a>
</p>

## ✨ About the project

**FitPulse** is a complete web application for managing a gym, built with **plain HTML5, CSS3 and JavaScript (ES6 modules and classes)**. No React, no Angular, no Vue, no build step.

It has two parts that share the same data:

- 🌐 **A public website** that presents the gym (services, programs, coaches, prices) and collects requests from visitors.
- 🏋️ **A management space** where the staff runs the gym day to day: members, coaches, classes, subscriptions, equipment and a dashboard with live statistics.

The interface is available in **French, Arabic (right-to-left) and English**, in a **light and a dark theme**, and it keeps working **offline**.

> 🎓 School project: JavaScript web development module, **EMSI 2026–2027**.

## 🔧 Key features

### 🌐 Public website
- **Landing page** with a bold hero, animated banners, about section, services, programs, coach team, pricing and a footer with opening hours.
- **Live numbers**: active members, coaches and classes are read from the same data as the management space.
- **"Open / Closed" badge** calculated in real time from the opening hours.
- **Request forms**: "Choose this plan" and "Book a session" open a validated form; the request lands instantly on the dashboard.

### 🔐 Authentication and roles
- Login page with session stored in `localStorage` and logout.
- **Two roles**: the **admin** can create, edit, delete and reset the data; the **user** has read-only access (action buttons are hidden and every action is checked).
- After logout, the browser **back button** can't reopen the app, and logging out in one tab logs out the others.

### 📋 Management of 6 entities (full CRUD)
**Members · Coaches · Classes · Subscriptions · Equipment · Requests**
- Lists with **pagination** (10 / 25 / 50), **sorting** on every column, **combinable filters** and an **instant search** (debounced).
- **CSV export** of the filtered list.
- **View, edit and delete** actions, with a **confirmation dialog** before every delete.
- **Forms generated from a config object** and validated live: required fields, email and phone format, letters only for names, minimum age (14), end date after start date, unique email…
- For a subscription, the **price and end date are calculated automatically** from the chosen plan.

### 📊 Dashboard
- Welcome card with three progress rings (class occupancy, active members, equipment in good condition) and the **upcoming classes**.
- **8 KPIs** and **7 charts** of 5 types (line, area, doughnut, stacked bars, bars, pie, polar area).
- **3 filters** (period, plan, class category) that recalculate everything; every chart can also be shown **as a table**.
- **New requests panel**: one click converts a visitor's request into a member, pre-fills the form and creates the matching subscription.

### 🌍 Languages and themes
- **FR / AR / EN**: all texts are in three translation files; the chosen language is remembered.
- **Arabic in RTL**: the whole layout flips thanks to CSS logical properties, with the Cairo font.
- **Light and dark themes** built on CSS variables; the charts recolor themselves too.

### ⭐ Bonus
- **OOP**: 13 ES6 classes (e.g. `Modal` → `FormModal` / `DetailsModal`, `Repository`, `Auth`, `Router`, `DataTable`).
- **Offline mode**: a Service Worker caches the files (network-first strategy).
- **Responsive** from phone to large screen, **keyboard accessible** (including the custom select lists), ARIA attributes, and status badges that never rely on color alone.
- **Always-fresh demo data**: dates in the JSON files are shifted to today, so the dashboard always shows recent activity.

## 📷 Screenshots

<p align="center">
  <img src="screenshots/landing-hero.jpg" alt="Landing page"/>
  <br><em>Public website: hero section (dark theme)</em>
</p>

<table>
  <tr>
    <td width="50%"><img src="screenshots/landing-about.jpg" alt="About section"/><p align="center"><em>About section with live numbers</em></p></td>
    <td width="50%"><img src="screenshots/landing-pricing.jpg" alt="Pricing"/><p align="center"><em>Pricing plans</em></p></td>
  </tr>
  <tr>
    <td><img src="screenshots/landing-request.jpg" alt="Request form"/><p align="center"><em>Request form sent from the website</em></p></td>
    <td><img src="screenshots/login.jpg" alt="Login"/><p align="center"><em>Login page</em></p></td>
  </tr>
</table>

<p align="center">
  <img src="screenshots/dashboard-dark.jpg" alt="Dashboard"/>
  <br><em>Dashboard: welcome card, upcoming classes and KPIs</em>
</p>

<table>
  <tr>
    <td width="50%"><img src="screenshots/dashboard-light.jpg" alt="Dashboard light theme"/><p align="center"><em>Light theme</em></p></td>
    <td width="50%"><img src="screenshots/dashboard-requests.jpg" alt="New requests"/><p align="center"><em>New requests, converted to members in one click</em></p></td>
  </tr>
  <tr>
    <td><img src="screenshots/members-list.jpg" alt="Members list"/><p align="center"><em>Members list: filters, sorting, search, CSV export</em></p></td>
    <td><img src="screenshots/members-form.jpg" alt="Member form"/><p align="center"><em>Form with live validation</em></p></td>
  </tr>
  <tr>
    <td><img src="screenshots/subscriptions-en-light.jpg" alt="Subscriptions in English"/><p align="center"><em>Subscriptions, in English and light theme</em></p></td>
    <td><img src="screenshots/dashboard-arabic.jpg" alt="Dashboard in Arabic"/><p align="center"><em>Arabic, right-to-left</em></p></td>
  </tr>
</table>

<p align="center">
  <img src="screenshots/dashboard-charts.jpg" width="80%" alt="Charts"/>
  <br><em>The 7 dashboard charts</em>
</p>

<p align="center">
  <img src="screenshots/mobile-landing.jpg" width="24%" alt="Mobile landing"/>
  &nbsp;
  <img src="screenshots/mobile-dashboard.jpg" width="24%" alt="Mobile dashboard"/>
  &nbsp;
  <img src="screenshots/mobile-members-arabic.jpg" width="24%" alt="Mobile members in Arabic"/>
  <br><em>Responsive: website, dashboard and members list (Arabic) on a phone</em>
</p>

## 🛠️ Technologies

| | Used for |
|---|---|
| **HTML5** | Semantic pages, `<dialog>` modals, ARIA attributes |
| **CSS3** | Variables for the two themes, Grid & Flexbox, logical properties for RTL, animations |
| **JavaScript ES6+** | Modules, classes, arrow functions, `async/await`, `fetch`, `localStorage`, Service Worker |
| **Chart.js** | The 7 dashboard charts |
| **SweetAlert2** | Notifications and confirmation dialogs |
| **Bootstrap Icons** | Interface icons |

All libraries and fonts are stored **locally** in `assets/vendor` and `assets/fonts`: the app depends on no external service.

## 📁 Project structure

```
FitPulse/
├── index.html          Public website
├── login.html          Login page
├── app.html            Management space (single-page app)
├── sw.js               Service Worker (offline mode)
├── manifest.json
├── assets/             CSS, fonts, images, libraries
├── data/               6 JSON files with demo data
└── js/
    ├── app.js          Entry point of the management space
    ├── core/           Repository, Auth, I18n, Router, Theme, Validator…
    ├── components/     DataTable, Modal, CustomSelect, LangSwitcher
    ├── entities/       One config object per entity
    ├── pages/          EntityPage, DashboardPage, landing, login
    └── i18n/           fr.js, ar.js, en.js
```

**The key idea:** each entity is described by a config object (fields, columns, filters, validation rules). A single class, `EntityPage`, reads it and builds the list, the form and the details view, so adding an entity needs no new component.

## 🌍 Try it online

👉 **[fitpulse-rho-rose.vercel.app](https://fitpulse-rho-rose.vercel.app)**: open the website, click **"Espace gestion"** and log in with one of the [demo accounts](#-demo-accounts) below.

## ⚙️ Run it locally

There is nothing to install. The only requirement is a **local web server**, because browsers block ES modules and `fetch()` of JSON files when a page is opened directly from the disk (`file://`).

1. **📥 Clone the repository** (or download the ZIP):
   ```bash
   git clone https://github.com/BouglaceMarouane/FitPulse.git
   cd FitPulse
   ```
2. **🌐 Start a local server**, either:
   - with the **Live Server** extension of VS Code (right-click `index.html` → *Open with Live Server*), **or**
   - with Python:
     ```bash
     python -m http.server 8000
     ```
3. **🚀 Open** [http://localhost:8000](http://localhost:8000) in your browser.

### 🔑 Demo accounts

| Role | Email | Password | Rights |
|---|---|---|---|
| 👑 Admin | `admin@app.com` | `admin123` | Read, create, edit, delete, reset data |
| 👤 User | `user@app.com` | `user123` | Read only |

> 💡 The data lives in your browser (`localStorage`). The admin can restore the original demo data at any time with **"Reset data"** in the side menu.

## 👥 Authors

- **BOUGLACE Marouane**
- **GOUACH Karam**

Supervised by **Majda LAFHEL**, EMSI, 2026–2027.

## ⭐ Support

If you like this project, leave a ⭐ on GitHub. Thanks, and happy coding! 🚀

## 📬 Stay in touch

- 📧 Email: bouglacemarouane@gmail.com
- 🌐 GitHub: [Bouglace Marouane](https://github.com/BouglaceMarouane)
- 🌍 LinkedIn: [Marouane Bouglace](https://www.linkedin.com/in/marouane-bouglace-68b17333b/)

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:C6F432,100:0A0B0A&height=80&section=footer" alt=""/>
</p>
