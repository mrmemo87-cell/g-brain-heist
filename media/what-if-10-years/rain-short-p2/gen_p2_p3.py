import torch, time
from diffusers import DiffusionPipeline
pipe = DiffusionPipeline.from_pretrained("SimianLuo/LCM_Dreamshaper_v7", safety_checker=None, requires_safety_checker=False).to("cpu")
ST = "cinematic digital painting, dramatic lighting, detailed, no people"
SC = {
 "g_fog": "flooded city swallowed by thick white fog and steam rising from still water, hot hazy sun glowing through the mist, rooftops barely visible, " + ST,
 "h_stilts": "wooden shacks and rooftop villages hanging high in the air on top of tall wet buildings, dry muddy ground far below, rope ladders, bright hazy daylight, " + ST,
 "i_mudstreet": "drained city street covered in mud, seaweed and shells, rusty abandoned cars, wet walls with a high water line, sunlight after a flood, " + ST,
 "j_window": "tall dark abandoned building covered in mud and barnacles at dusk, one single warm glowing window near the ground, everything else dark, " + ST,
 "k_door": "dark concrete basement corridor, a heavy rusty steel door at the end, warm light leaking from under the door, puddles on the floor, " + ST,
 "l_garden": "hidden underground room full of green plants in pots and a hundred warm glowing lamps and lanterns, cozy secret garden, " + ST,
 "m_flower": "a single small yellow flower growing out of cracked wet mud in a sunlit ruined city street, soft morning light, shallow depth of field, " + ST,
}
for name, p in SC.items():
    for seed in (1, 2):
        t = time.time()
        im = pipe(p, num_inference_steps=6, guidance_scale=8.0, width=512, height=912, generator=torch.Generator().manual_seed(seed)).images[0]
        im.save(f"{name}_{seed}.png"); print(name, seed, round(time.time() - t), flush=True)
