from decimal import Decimal

from .models import Product


def get_cart(session):
    cart = session.get("cart", {})
    if not isinstance(cart, dict):
        cart = {}
    return cart


def save_cart(session, cart):
    session["cart"] = cart
    session.modified = True


def get_cart_items(session):
    cart = get_cart(session)
    ids = [int(product_id) for product_id in cart.keys()]
    products = Product.objects.filter(id__in=ids, is_active=True)
    items = []
    total = Decimal("0.00")

    for product in products:
        quantity = int(cart.get(str(product.id), 0))
        if quantity < 1:
            continue
        line_total = product.price * quantity
        total += line_total
        items.append(
            {
                "product": product,
                "quantity": quantity,
                "line_total": line_total,
            }
        )

    return items, total


def get_cart_totals(session):
    cart = get_cart(session)
    count = sum(int(quantity) for quantity in cart.values())
    return {"count": count}
