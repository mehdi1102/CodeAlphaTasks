from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.models import Group, User
from django import forms
from django.http import JsonResponse
from django.db.models import Sum
from django.urls import path
from django.utils.html import format_html

from .models import Order, OrderItem, Product


admin.site.site_header = "Mehdi's Store Admin"
admin.site.site_title = "Mehdi's Store Admin"
admin.site.index_title = "Store Control Center"


try:
    admin.site.unregister(Group)
except admin.sites.NotRegistered:
    pass

if not admin.site.is_registered(User):
    admin.site.register(User, UserAdmin)


class OrderItemInline(admin.StackedInline):
    model = OrderItem
    extra = 0
    fields = ("product", "quantity", "price", "line_total_display")
    readonly_fields = ("product", "quantity", "price", "line_total_display")
    can_delete = False

    def has_add_permission(self, request, obj):
        return False

    @admin.display(description="Line total")
    def line_total_display(self, item):
        if not item.pk:
            return "-"
        return f"${item.line_total}"


class ProductAdminForm(forms.ModelForm):
    image_url = forms.CharField(
        required=False,
        label="Image URL",
        help_text="Optional. Use a full URL that starts with http:// or https://.",
    )

    class Meta:
        model = Product
        fields = "__all__"

    def clean_image_url(self):
        image_url = (self.cleaned_data.get("image_url") or "").strip()
        if image_url and not image_url.startswith(("http://", "https://")):
            return ""
        return image_url


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    form = ProductAdminForm
    list_display = ("name", "price", "stock", "stock_status", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "description")
    list_editable = ("stock", "is_active")
    list_per_page = 50
    fieldsets = (
        ("Product details", {"fields": ("name", "description", "highlights", "image_url")}),
        ("Pricing and inventory", {"fields": ("price", "stock", "is_active")}),
    )

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("live-feed/", self.admin_site.admin_view(self.live_feed), name="store_product_live_feed"),
        ]
        return custom_urls + urls

    def live_feed(self, request):
        return JsonResponse(
            {
                "total": Product.objects.count(),
                "active": Product.objects.filter(is_active=True).count(),
                "lowStock": Product.objects.filter(stock__gt=0, stock__lt=10).count(),
                "outOfStock": Product.objects.filter(stock=0).count(),
                "totalUnits": Product.objects.aggregate(total=Sum("stock"))["total"] or 0,
            }
        )

    @admin.display(description="Inventory")
    def stock_status(self, product):
        if product.stock == 0:
            label = "Out of stock"
            class_name = "admin-pill admin-pill-danger"
        elif product.stock < 10:
            label = "Low stock"
            class_name = "admin-pill admin-pill-warning"
        else:
            label = "Ready"
            class_name = "admin-pill admin-pill-success"

        return format_html('<span class="{}">{}</span>', class_name, label)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "full_name", "status", "total", "created_at")
    list_display_links = ("id", "customer")
    list_editable = ("status",)
    list_filter = ("status", "created_at")
    search_fields = ("full_name", "email", "user__username")
    list_select_related = ("user",)
    list_per_page = 100
    save_on_top = True
    date_hierarchy = "created_at"
    actions = ("mark_pending", "mark_paid", "mark_shipped", "mark_cancelled")
    inlines = [OrderItemInline]
    readonly_fields = ("created_at", "card_last4")
    fieldsets = (
        ("Order status", {"fields": ("status", "total", "created_at")}),
        ("Customer details", {"fields": ("user", "full_name", "email", "phone", "address")}),
        ("Payment", {"fields": ("payment_method", "card_last4")}),
    )

    @admin.display(description="Customer", ordering="user__username")
    def customer(self, order):
        return order.user.username

    @admin.action(description="Mark selected orders as pending")
    def mark_pending(self, request, queryset):
        self._update_status(request, queryset, "pending")

    @admin.action(description="Mark selected orders as paid")
    def mark_paid(self, request, queryset):
        self._update_status(request, queryset, "paid")

    @admin.action(description="Mark selected orders as shipped")
    def mark_shipped(self, request, queryset):
        self._update_status(request, queryset, "shipped")

    @admin.action(description="Mark selected orders as cancelled")
    def mark_cancelled(self, request, queryset):
        self._update_status(request, queryset, "cancelled")

    def _update_status(self, request, queryset, status):
        updated = queryset.update(status=status)
        self.message_user(request, f"{updated} order(s) updated to {status}.")

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("live-feed/", self.admin_site.admin_view(self.live_feed), name="store_order_live_feed"),
        ]
        return custom_urls + urls

    def live_feed(self, request):
        recent_orders = Order.objects.select_related("user").order_by("-created_at")[:8]
        status_counts = {
            status: Order.objects.filter(status=status).count()
            for status, _label in Order.STATUS_CHOICES
        }

        return JsonResponse(
            {
                "total": Order.objects.count(),
                "statusCounts": status_counts,
                "orders": [
                    {
                        "id": order.id,
                        "customer": order.full_name,
                        "status": order.get_status_display(),
                        "total": str(order.total),
                        "created": order.created_at.strftime("%b %d, %Y %H:%M"),
                    }
                    for order in recent_orders
                ],
            }
        )
