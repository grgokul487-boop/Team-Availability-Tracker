# Team Availability Tracker

A responsive dashboard that shows who on a team is available. Flip a member's toggle and the change is saved permanently in an SQLite database through a Flask REST API.

## Features

- Member cards with name, role, status and an animated toggle
- Live counts of total, available and unavailable members
- Green cards for available members, grey cards for unavailable members
- The card and counts change only after the server confirms the save
- Failed requests revert the toggle, show an error and re-check the saved state
- Database and sample members are created automatically on first run
- Responsive layout with a mobile menu

## Technologies Used

Python 3.10+, Flask 3, SQLite, HTML, CSS, JavaScript, REST API, Fetch API

## Database Structure

File: `team.db`, table: `members`

| Column      | Type                              | Description                  |
|-------------|-----------------------------------|------------------------------|
| `id`        | INTEGER PRIMARY KEY AUTOINCREMENT | Unique member ID             |
| `name`      | TEXT NOT NULL                     | Member name                  |
| `role`      | TEXT NOT NULL                     | Job role                     |
| `available` | BOOLEAN DEFAULT TRUE              | 1 = available, 0 = unavailable |

Sample members are inserted only when the table is first created, so restarting never creates duplicates.

## API Endpoints

### `GET /members`

Returns all members. Response `200`:

```json
[
  {"id": 1, "name": "Gokul Raj", "role": "Team Lead", "available": true},
  {"id": 2, "name": "Arun Kumar", "role": "Frontend Developer", "available": false}
]
```

### `PATCH /members/<id>`

Updates one member. Header: `Content-Type: application/json`

Request:

```json
{"available": false}
```

Response `200`:

```json
{"id": 1, "name": "Gokul Raj", "role": "Team Lead", "available": false}
```

Errors are returned as `{"error": "message"}`:

| Status | Reason |
|--------|--------|
| 400 | Invalid JSON, missing or extra fields, or `available` is not `true`/`false` |
| 404 | Member does not exist |
| 405 | HTTP method not allowed |
| 415 | Content-Type is not `application/json` |
| 500 | Database or server error |

## Project Structure

```
team-availability-tracker/
├── app.py               Flask server, API and database code
├── team.db              SQLite database (created automatically)
├── requirements.txt     Python dependencies
├── README.md
├── templates/
│   └── index.html       Dashboard page
├── static/
│   ├── style.css        Styling and responsive layout
│   └── script.js        Fetch calls, toggles and counts
└── screenshots/
    ├── desktop.png
    └── mobile.png
```

## Installation (Windows CMD)

1. Install Python 3.10 or newer from https://www.python.org/downloads/ (tick **Add Python to PATH**).
2. Unzip the project and open CMD in the project folder:

```cmd
cd path\to\team-availability-tracker
```

### Virtual environment setup

```cmd
python -m venv venv
venv\Scripts\activate
```

### Install dependencies

```cmd
pip install -r requirements.txt
```

## How to Run

```cmd
python app.py
```

Open http://127.0.0.1:5000 in your browser. Press `Ctrl + C` to stop the server.

Next time, you only need:

```cmd
cd path\to\team-availability-tracker
venv\Scripts\activate
python app.py
```

To reset to the original sample data, stop the server, run `del team.db`, then start it again.

## How to Test the Availability Toggles

1. **Turn off:** click a green member's toggle. The card turns grey and the counts change.
2. **Turn on:** click it again. The card turns green.
3. **Refresh:** change a member and press `F5`. The change is still there.
4. **Restart:** press `Ctrl + C`, run `python app.py` again and reload. The change is still there.
5. **Failure:** stop the server but keep the page open, then click a toggle. It switches back and an error appears.
6. **Unknown ID:** with the server running, open a second CMD window and run:

```cmd
curl -i -X PATCH http://127.0.0.1:5000/members/9999 -H "Content-Type: application/json" -d "{\"available\": false}"
```

The response is `404 NOT FOUND`.

## Screenshots

### Desktop

![Desktop layout](screenshots/desktop.png)

### Mobile

<img src="screenshots/mobile.png" alt="Mobile layout" width="390">

## Upload to a Public GitHub Repository

1. Install Git from https://git-scm.com/download/win
2. Create a new **Public** repository at https://github.com/new named `team-availability-tracker`. Do not add a README there.
3. In CMD, inside the project folder (replace `YOUR_USERNAME`):

```cmd
(echo venv/& echo __pycache__/& echo *.pyc)> .gitignore
git init
git add .
git commit -m "Add Team Availability Tracker"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/team-availability-tracker.git
git push -u origin main
```

If Git asks who you are, run these once and repeat the commit:

```cmd
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## Note

This runs Flask's built-in server for local development and has no login. Add authentication and a production server (such as Waitress) before putting it on the internet.
