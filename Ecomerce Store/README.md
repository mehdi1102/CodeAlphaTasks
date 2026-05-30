# Mehdi's E-commerce Store

A Django e-commerce store with product browsing, account registration, a session-based cart, checkout, order history, and admin management.

## Features

- Product listing and product detail pages
- Category filtering and product galleries
- Session-based shopping cart
- User registration, login, logout, and account updates
- Checkout with cash-on-delivery or demo card payment flow
- Order history and order detail pages
- Django admin pages for managing products and orders
- Sample product seeding command

## Tech Stack

- Python
- Django 5
- SQLite for local development
- HTML, CSS, and JavaScript

## Local Setup

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py seed_products
python manage.py createsuperuser
python manage.py runserver
```

Open `http://127.0.0.1:8000/` in your browser.

On macOS or Linux, activate the virtual environment with:

```bash
source .venv/bin/activate
```

## Environment Variables

Create a local `.env` file from `.env.example`.

```env
SECRET_KEY=replace-this-with-a-long-random-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
```

For deployment, set `DEBUG=False`, use a strong `SECRET_KEY`, and add your production domain to `ALLOWED_HOSTS`.
