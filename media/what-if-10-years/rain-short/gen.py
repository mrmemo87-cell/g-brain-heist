import torch, time
from diffusers import DiffusionPipeline
pipe = DiffusionPipeline.from_pretrained("SimianLuo/LCM_Dreamshaper_v7", safety_checker=None, requires_safety_checker=False).to("cpu")
ST = "cinematic digital painting, moody dramatic lighting, heavy rain, detailed, no people"
SC = {
 "a_drowned": "a drowned city seen from above, only the tops of skyscrapers rise out of an endless grey sea, storm clouds, " + ST,
 "b_street": "city street at dusk flooding with brown water, half submerged cars, shop lights reflecting in water, low angle, " + ST,
 "c_stairs": "dark apartment stairwell at night, black water rising up the concrete stairs, a single weak emergency light, blackout, " + ST,
 "d_roofs": "flooded city, rooftops covered with tents, tarps and small shacks with warm lanterns, rope bridges between roofs, " + ST,
 "e_village": "floating village of rafts and boats tied together between flooded buildings, lanterns, grey sky, never any sun, " + ST,
 "f_sun": "flooded silent city at dawn, calm flat water like a mirror, a single golden sunbeam breaking through dark clouds, no rain, cinematic digital painting, detailed, no people",
}
for name, p in SC.items():
    for seed in (1, 2):
        t = time.time()
        im = pipe(p, num_inference_steps=6, guidance_scale=8.0, width=512, height=912, generator=torch.Generator().manual_seed(seed)).images[0]
        im.save(f"{name}_{seed}.png"); print(name, seed, round(time.time() - t), flush=True)
