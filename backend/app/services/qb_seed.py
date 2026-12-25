from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.qb_orders import MenuItem, Restaurant

SAMPLE_RESTAURANTS = [
    {
        "name": "Spice Route Kitchen",
        "cuisine": "North Indian, Biryani, Tandoor",
        "rating": 4.5,
        "delivery_time_mins": 22,
        "area": "Indiranagar",
        "offer_text": "Flat ₹75 off above ₹299",
        "is_veg_only": False,
        "image_url": "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&auto=format&fit=crop&q=80",
        "menu": [
            ("Hyderabadi Dum Biryani", "Slow-cooked basmati rice with aromatic whole spices and raita.", "Biryani", 249, False, True),
            ("Paneer Tikka Masala", "Char-grilled cottage cheese cubes in rich tomato-cashew gravy.", "Mains", 229, True, True),
            ("Garlic Butter Naan", "Tandoor-baked flatbread brushed with garlic butter.", "Breads", 59, True, False),
            ("Classic Mango Lassi", "Chilled thick yoghurt drink blended with Alphonso mango.", "Beverages", 89, True, False),
        ],
    },
    {
        "name": "Udupi Tiffin House",
        "cuisine": "South Indian, Dosa, Filter Coffee",
        "rating": 4.6,
        "delivery_time_mins": 16,
        "area": "Koramangala",
        "offer_text": "Free filter coffee above ₹199",
        "is_veg_only": True,
        "image_url": "https://images.unsplash.com/photo-1630383249896-424e482df921?w=800&auto=format&fit=crop&q=80",
        "menu": [
            ("Crispy Ghee Roast Dosa", "Golden fermented crepe with coconut chutney and hot sambar.", "Dosa", 119, True, True),
            ("Steamed Idli Vada Combo", "Two fluffy idlis paired with a crispy medu vada.", "Breakfast", 99, True, True),
            ("Rava Kesari Bath", "Warm semolina dessert infused with saffron and roasted cashews.", "Desserts", 75, True, False),
            ("Madras Filter Coffee", "Authentic decoction coffee frothed in traditional style.", "Beverages", 49, True, True),
        ],
    },
    {
        "name": "Crust & Oven Pizzeria",
        "cuisine": "Wood-Fired Pizza, Pasta, Garlic Bread",
        "rating": 4.4,
        "delivery_time_mins": 26,
        "area": "HSR Layout",
        "offer_text": "20% off on first order",
        "is_veg_only": False,
        "image_url": "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&auto=format&fit=crop&q=80",
        "menu": [
            ("Margherita Classic Pizza", "San Marzano tomato sauce, fresh mozzarella, and basil leaves.", "Pizza", 299, True, True),
            ("Smoky BBQ Chicken Pizza", "Wood-fired crust topped with grilled BBQ chicken and red onions.", "Pizza", 369, False, True),
            ("Creamy Alfredo Penne", "Al dente pasta tossed in parmesan garlic cream sauce.", "Pasta", 259, True, False),
            ("Cheesy Garlic Breadsticks", "Baked fresh with herb butter and mozzarella dip.", "Sides", 139, True, False),
        ],
    },
    {
        "name": "Green Bowl Express",
        "cuisine": "Healthy Bowls, Salads, Fresh Juices",
        "rating": 4.5,
        "delivery_time_mins": 18,
        "area": "JP Nagar",
        "offer_text": "₹50 off on wellness bowls",
        "is_veg_only": True,
        "image_url": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80",
        "menu": [
            ("Roasted Paneer Quinoa Bowl", "Protein-rich quinoa, grilled paneer, avocado, and lime dressing.", "Bowls", 279, True, True),
            ("Mediterranean Chickpea Salad", "Crispy cucumber, olives, feta, cherry tomatoes, and herbs.", "Salads", 219, True, False),
            ("Cold-Pressed Watermelon Juice", "No added sugar, freshly pressed daily.", "Beverages", 95, True, True),
            ("Overnight Chia Berry Jar", "Chilled almond milk chia pudding topped with berries.", "Desserts", 149, True, False),
        ],
    },
    {
        "name": "Wok Street Asian",
        "cuisine": "Chinese, Noodles, Momos",
        "rating": 4.3,
        "delivery_time_mins": 24,
        "area": "Whitefield",
        "offer_text": "Buy 1 Get 1 on Momos",
        "is_veg_only": False,
        "image_url": "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=800&auto=format&fit=crop&q=80",
        "menu": [
            ("Veg Hakka Noodles", "Wok-tossed noodles with crisp bell peppers and soy-garlic sauce.", "Noodles", 189, True, True),
            ("Crispy Chilli Chicken", "Tender chicken tossed with chillies, scallions, and tangy glaze.", "Starters", 239, False, True),
            ("Steamed Veg Momos (8 pcs)", "Served with fiery roasted red chilli chutney.", "Momos", 129, True, False),
            ("Classic Fried Rice", "Fragrant jasmine rice tossed with spring onions and vegetables.", "Rice", 179, True, False),
        ],
    },
]


def seed_restaurants_if_empty(db: Session) -> None:
    count = db.scalar(select(func.count(Restaurant.id))) or 0
    if count > 0:
        return

    for data in SAMPLE_RESTAURANTS:
        restaurant = Restaurant(
            name=data["name"],
            cuisine=data["cuisine"],
            rating=data["rating"],
            delivery_time_mins=data["delivery_time_mins"],
            area=data["area"],
            offer_text=data["offer_text"],
            is_veg_only=data["is_veg_only"],
            image_url=data["image_url"],
            is_open=True,
        )
        db.add(restaurant)
        db.flush()

        for name, desc, category, price, is_veg, is_rec in data["menu"]:
            db.add(
                MenuItem(
                    restaurant_id=restaurant.id,
                    name=name,
                    description=desc,
                    category=category,
                    price_inr=price,
                    is_veg=is_veg,
                    is_available=True,
                    is_recommended=is_rec,
                )
            )

    db.commit()