# OwlTech Auth - MFA Fatigue Security Lab

An interactive classroom demo that shows how MFA "push fatigue" attacks work and how number matching and rate limiting help stop them. Built with plain HTML, CSS and JavaScript, and styled to match the OwlTech File Manager from CS 3502 Project 3.

> Everything in this demo is simulated in the browser. There are no real accounts, no real authentication and no network requests.

## 🚀 Features

### Attack & Defense Scenarios

* **01 · Vulnerable MFA** - The attacker sends push prompts one at a time. Approving any of them grants a simulated session, showing how alert fatigue leads to a breach.
* **02 · Number Matching** - The login screen shows a two-digit number that must be typed on the phone before approval works. A blind "Approve" tap is rejected.
* **03 · Rate Limiting** - Only 3 prompts are allowed in a rolling 30-second window. A burst of 5 shows the extra prompts being blocked.

### Simulation

* **Login Portal** - The simulated sign-in page the attacker is using, with its MFA status box
* **User's Phone** - A simulated device where prompts arrive and are approved or denied
* **Live Session Counters** - Prompts sent, denied, blocked, session status and protection level
* **Event Log** - Every prompt, denial, block and approval with a timestamp, type and result

### Desktop-App Interface

* **Menu Bar** - File, Edit and Navigate menus with working commands
* **Toolbar** - Send prompts, approve/deny, reset, clear the log and step between scenarios
* **Path Bar** - Shows the current scenario as a path, with a Go button
* **Quick Access Tree** - Switch scenarios and view session counters
* **Status Bar** - Instructions for the current scenario and the event count
* **About Dialog** - The teaching note for each scenario, in a Properties-style window

### User Experience

* **Keyboard Shortcuts** - Mirrors the file manager's global key handler
* **Responsive Design** - Stacks into one column on narrow screens
* **No Setup** - No build step, dependencies or server required

## 🛠 Tech Stack

* [HTML5](https://developer.mozilla.org/en-US/docs/Web/HTML) – Page structure
* [CSS3](https://developer.mozilla.org/en-US/docs/Web/CSS) – Styling, recreating the JavaFX "Modena" look of the OwlTech File Manager
* [JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript) – Simulation logic, no frameworks or libraries

## 📁 Project Structure

```
owltech_auth/
├── README.md      # Project documentation
├── index.html     # Page layout: menu bar, toolbar, path bar, tree, portal, phone, event log, status bar
├── styles.css     # Styling
└── app.js         # Simulation state, scenarios, event log, menus and keyboard shortcuts
```

## 🚀 Getting Started

### Prerequisites

* Any modern web browser (Chrome, Safari, Firefox or Edge)
* Optional: Python 3, to serve the page locally

### Installation

1. **Get the project folder**

```
cd owltech_auth
```

2. **Open the demo**

Double-click `index.html`, or open it from the terminal:

```
open index.html
```

3. **Optional: serve it locally**

```
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser.

## 🔧 Development

### Key Features Implementation

#### Push Fatigue (Scenario 01)

* `sendPrompt()` sends one simulated push to the phone
* `approve()` grants a simulated session as soon as any prompt is approved
* Shows that push-only MFA depends entirely on the user never slipping up

#### Number Matching (Scenario 02)

* Each prompt gets a random number from 10 to 99, shown on the login portal
* `approve()` compares the number typed on the phone with that number
* A wrong or missing number is rejected and logged as a security event

#### Rate Limiting (Scenario 03)

* `state.attempts` keeps the timestamps of recent prompts
* Prompts older than 30 seconds are dropped from the list before each send
* Once 3 prompts are in the window, further prompts are blocked and counted

#### Event Log

* `log()` adds an entry with a time, message, type and result
* `renderLog()` draws the entries as table rows, like the file manager's file table
* Message text is HTML-escaped before it is displayed

### Simulation State

Everything the demo tracks is in one `state` object in `app.js`:

* `mode` - The current scenario (`vulnerable`, `matching` or `limited`)
* `sent` / `denied` / `blocked` - Session counters
* `pending` - Whether a prompt is waiting on the phone
* `approved` - Whether the simulated session was granted
* `attempts` - Prompt timestamps for rate limiting
* `code` - The current number-matching code
* `logs` - Event log entries, newest first

Scenario text (titles, descriptions, button labels and teaching notes) is kept in the `config` object, so a new scenario can be added there.

### Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| ⌘/Ctrl + N | Send MFA prompt |
| ⌘/Ctrl + Enter | Approve request |
| Backspace / Delete | Deny request |
| F5 | Reset scenario |
| Alt + ← / → | Previous / next scenario |
| Enter (in number box) | Approve request |
| Escape | Close menus and dialogs |

### 🦺 Safety

* No real authentication, credentials or user data
* No network requests or external libraries
* The email and password on the login portal are placeholders and the fields are disabled

## 🎨 UI/UX Features

* **Color-Coded Events** - Amber for prompts, red for denials and blocks, green for approvals
* **Responsive Design** - Works on desktop and mobile

## 📝 Environment Variables

None. The demo runs entirely in the browser and needs no API keys or configuration.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support, please open an issue in the GitHub repository or contact the development team.

Built with ❤️ using HTML, CSS, and JavaScript
