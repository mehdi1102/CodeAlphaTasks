import re

from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User


class RegisterForm(UserCreationForm):
    email = forms.EmailField(required=True)

    class Meta:
        model = User
        fields = ["username", "email", "password1", "password2"]


class AccountForm(forms.ModelForm):
    class Meta:
        model = User
        fields = ["username", "first_name", "last_name", "email"]
        widgets = {
            "username": forms.TextInput(attrs={"placeholder": "Username"}),
            "first_name": forms.TextInput(attrs={"placeholder": "First name"}),
            "last_name": forms.TextInput(attrs={"placeholder": "Last name"}),
            "email": forms.EmailInput(attrs={"placeholder": "Email address"}),
        }


class CheckoutForm(forms.Form):
    PAYMENT_CHOICES = [
        ("cod", "Cash on delivery"),
        ("card", "Card payment"),
    ]

    full_name = forms.CharField(max_length=120)
    email = forms.EmailField()
    phone = forms.CharField(max_length=30)
    address = forms.CharField(widget=forms.Textarea(attrs={"rows": 4}))
    payment_method = forms.ChoiceField(
        choices=PAYMENT_CHOICES,
        initial="cod",
        widget=forms.RadioSelect,
    )
    card_name = forms.CharField(
        max_length=120,
        required=False,
        label="Name on card",
        widget=forms.TextInput(attrs={"placeholder": "Name on card"}),
    )
    card_number = forms.CharField(
        max_length=19,
        required=False,
        label="Card number",
        widget=forms.TextInput(
            attrs={
                "placeholder": "1234 5678 9012 3456",
                "inputmode": "numeric",
                "autocomplete": "cc-number",
                "maxlength": "19",
            }
        ),
    )
    card_expiry = forms.CharField(
        max_length=5,
        required=False,
        label="Expiry",
        widget=forms.TextInput(
            attrs={
                "placeholder": "MM/YY",
                "inputmode": "numeric",
                "autocomplete": "cc-exp",
                "maxlength": "5",
            }
        ),
    )
    card_cvv = forms.CharField(
        max_length=4,
        required=False,
        label="CVV",
        widget=forms.PasswordInput(
            attrs={
                "placeholder": "123",
                "inputmode": "numeric",
                "autocomplete": "cc-csc",
                "maxlength": "4",
            }
        ),
    )

    def clean(self):
        cleaned_data = super().clean()
        payment_method = cleaned_data.get("payment_method")

        if payment_method == "card":
            required_fields = ["card_name", "card_number", "card_expiry", "card_cvv"]
            for field in required_fields:
                if not cleaned_data.get(field):
                    self.add_error(field, "This field is required for card payment.")

            raw_card_number = cleaned_data.get("card_number") or ""
            card_number = raw_card_number.replace(" ", "")
            if card_number and (not card_number.isdigit() or len(card_number) != 16):
                self.add_error("card_number", "Enter a valid card number.")

            expiry = cleaned_data.get("card_expiry") or ""
            if expiry and not re.fullmatch(r"(0[1-9]|1[0-2])/\d{2}", expiry):
                self.add_error("card_expiry", "Enter expiry as MM/YY.")

            cvv = cleaned_data.get("card_cvv") or ""
            if cvv and not re.fullmatch(r"\d{3,4}", cvv):
                self.add_error("card_cvv", "Enter a valid CVV.")

        return cleaned_data
