import torch, time, os
from diffusers import DiffusionPipeline
pipe = DiffusionPipeline.from_pretrained("SimianLuo/LCM_Dreamshaper_v7", safety_checker=None, requires_safety_checker=False).to("cpu")
ST = "cinematic digital painting, dramatic lighting, detailed, completely empty, no people"
SC = {
 "01_mannequin": "shop window at dawn with one elegant mannequin in a red coat, empty street reflected in the glass, soft lonely light",
 "02_city_morning": "wide empty city avenue on a bright sunny morning, abandoned cars with open doors, long shadows, blue sky",
 "03_highway": "empty multi lane highway through a city, one red sports car parked sideways, golden sunshine, joyful mood",
 "04_hotel": "luxury five star hotel suite with a huge messy bed, ice cream tubs and snacks everywhere, big window with city view, warm light",
 "05_supermarket_doors": "supermarket entrance with open automatic glass doors, bright lights on inside, empty car park, overcast day",
 "06_checkout": "empty supermarket checkout counter with banknotes left on it, bright aisles behind, quiet, fluorescent light",
 "07_noon_city": "rooftop view of a silent old city at midday with a minaret and a clock tower, hot white sun, still air, birds",
 "08_empty_room": "bare empty room with one wooden chair, a small table with a single red button, pale light from a small window, psychological",
 "09_phone_night": "dark bedroom at night, a glowing smartphone lying on a bed, blue light on the wall, lonely",
 "10_blackout": "city skyline at night going dark block by block, half the buildings lit and half black, stars appearing, ominous",
 "11_dark_kitchen": "dark kitchen at night lit by a single candle, open silent fridge, shadows",
 "12_tap": "old kitchen sink close up, a tap with one last drop of water, dusty morning light",
 "13_rotten_market": "abandoned supermarket interior, dark, rotten fruit and vegetables on shelves, flies, green mould, shafts of light",
 "14_doors": "long apartment corridor with many closed doors, scratch marks on a door, dim daylight at the far end",
 "15_home_cat": "cosy living room at sunset lit by candles, a blanket on a sofa, a food bowl on the floor, warm orange light",
 "16_pavement": "cracked empty city pavement and street, weeds growing, shops with dusty windows, flat grey daylight",
 "17_birthday": "dark dining room, a small cake with one lit candle on a big table with many empty chairs, candlelight",
 "18_dinner": "dining table set for two with two plates, candles, a mannequin in a red coat sitting on one chair, strange lonely warm light",
 "19_pharmacy": "abandoned dark pharmacy, dusty shelves with medicine boxes, broken glass door, cold light",
 "20_stairs": "tall empty concrete staircase with a metal handrail in an abandoned building, cold light from above",
 "21_dead_cars": "city road one year abandoned, rusty cars with flat tyres covered in leaves and vines, tall grass through the asphalt",
 "22_mall_deer": "overgrown abandoned shopping mall atrium, trees and grass growing inside, deer walking, sunbeams through a broken glass roof",
 "23_stars": "dark silent city at night under a spectacular milky way, thousands of stars, no city lights, seen from a rooftop",
 "24_far_light": "night landscape, dark hills beyond a dead city, one tiny warm light in a window of a distant house on a hill",
 "25_run_road": "dark country road at night climbing a hill toward a small house with one glowing light, moonlight, urgency",
 "26_lamp": "small solar garden lamp glowing in an overgrown garden at blue dawn beside an empty house, dew, quiet",
 "27_writing": "aerial view of a city rooftop with giant white painted letters, empty overgrown streets around, morning light",
 "28_queue": "empty bakery with a queue rope barrier and a ticket machine, dusty sunbeams, nostalgic warm light",
 "29_sunrise": "empty city at sunrise seen from a hill, golden light, green plants taking over buildings, peaceful and hopeful",
}
for name, p in SC.items():
    f = f"img/{name}.png"
    if os.path.exists(f): continue
    t = time.time()
    im = pipe(p + ", " + ST, num_inference_steps=6, guidance_scale=8.0, width=912, height=512, generator=torch.Generator().manual_seed(3)).images[0]
    im.save(f); print(name, round(time.time() - t), flush=True)
