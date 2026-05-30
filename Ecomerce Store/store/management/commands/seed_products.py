from django.core.management.base import BaseCommand

from store.models import Product


class Command(BaseCommand):
    help = "Seed sample products for the store."

    def handle(self, *args, **options):
        products = [
            {
                "name": "Aurora Smart Watch",
                "description": "Fitness tracking, notifications, heart-rate monitoring, and a bright always-on display.",
                "price": "79.99",
                "stock": 25,
                "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Nimbus Headphones",
                "description": "Wireless over-ear headphones with active noise cancellation and 32-hour battery life.",
                "price": "129.00",
                "stock": 18,
                "image_url": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Volt Charging Dock",
                "description": "Fast desktop charging dock for phones, earbuds, and compact accessories.",
                "price": "44.50",
                "stock": 40,
                "image_url": "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Terra Backpack",
                "description": "Weather-resistant everyday backpack with laptop storage and quick-access pockets.",
                "price": "64.99",
                "stock": 30,
                "image_url": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Luma Desk Lamp",
                "description": "Minimal LED lamp with touch controls, dimming, and warm-to-cool color temperature.",
                "price": "38.75",
                "stock": 22,
                "image_url": "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Pulse Bluetooth Speaker",
                "description": "Portable speaker with rich bass, splash resistance, and all-day battery performance.",
                "price": "58.00",
                "stock": 35,
                "image_url": "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Nova Mechanical Keyboard",
                "description": "Compact wireless mechanical keyboard with hot-swap switches and soft RGB backlighting.",
                "price": "89.99",
                "stock": 20,
                "image_url": "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "PixelView 27 Monitor",
                "description": "Slim 27-inch QHD monitor with vivid color, low-blue-light mode, and USB-C display input.",
                "price": "249.00",
                "stock": 12,
                "image_url": "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Orbit Wireless Mouse",
                "description": "Ergonomic rechargeable mouse with silent clicks, precision tracking, and multi-device pairing.",
                "price": "36.50",
                "stock": 32,
                "image_url": "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "CoreBook Pro Sleeve",
                "description": "Protective laptop sleeve with padded lining, accessory pocket, and water-resistant fabric.",
                "price": "28.99",
                "stock": 45,
                "image_url": "https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "StreamPro Webcam",
                "description": "Full HD webcam with autofocus, noise-reducing microphone, and low-light correction.",
                "price": "69.99",
                "stock": 24,
                "image_url": "https://images.unsplash.com/photo-1587826080692-f439cd0b70da?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Flex Tablet Stand",
                "description": "Adjustable aluminum stand for tablets, e-readers, and compact touchscreen displays.",
                "price": "32.00",
                "stock": 38,
                "image_url": "https://images.unsplash.com/photo-1611532736597-de2d4265fba3?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "SignalMax Wi-Fi Router",
                "description": "Dual-band router with wide home coverage, fast setup, and stable streaming performance.",
                "price": "119.50",
                "stock": 16,
                "image_url": "https://images.unsplash.com/photo-1606904825846-647eb07f5be2?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "PocketVault SSD 1TB",
                "description": "Portable solid-state drive with fast transfers, compact build, and USB-C connectivity.",
                "price": "98.75",
                "stock": 27,
                "image_url": "https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "LinkHub USB-C Dock",
                "description": "Multi-port USB-C hub with HDMI, card reader, pass-through charging, and compact travel design.",
                "price": "54.99",
                "stock": 33,
                "image_url": "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Aero Gaming Controller",
                "description": "Wireless controller with responsive triggers, textured grips, and long battery life.",
                "price": "72.00",
                "stock": 21,
                "image_url": "https://images.unsplash.com/photo-1600080972464-8e5f35f63d08?auto=format&fit=crop&w=900&q=80",
            },
        ]

        for data in products:
            Product.objects.update_or_create(name=data["name"], defaults=data)

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(products)} products."))
