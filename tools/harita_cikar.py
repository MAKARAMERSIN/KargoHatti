"""turkey-map-react veri dosyalarini METIN olarak okuyup oyun icin iller.json uretir.
Paket kodu calistirilmaz. Kullanim: python3 -I harita_cikar.py <data_klasoru> <cikti.json>"""
import json, re, sys

data_dir, out_path = sys.argv[1], sys.argv[2]
idx = open(f"{data_dir}/index.js", encoding="utf-8").read()
geo = open(f"{data_dir}/geography.js", encoding="utf-8").read()

cities = re.findall(r'"id":\s*"([a-z]+)",\s*"plateNumber":\s*(\d+),\s*"name":\s*"([^"]+)",\s*"path":\s*"([^"]+)"', idx)

def rnd(path):
    return re.sub(r"-?\d+\.\d+", lambda m: ("%.1f" % float(m.group())).rstrip("0").rstrip("."), path)

blocks = {}
for m in re.finditer(r"\n    ([a-z]+): \{(.*?)\n    \},", geo, re.S):
    blocks[m.group(1)] = m.group(2)

out = []
for cid, plate, name, path in cities:
    b = blocks[cid]
    cx, cy = re.search(r"centroid: \{ x: ([\d.]+), y: ([\d.]+) \}", b).groups()
    nb = re.findall(r"'([a-z]+)'", re.search(r"neighbors: \[(.*?)\]", b, re.S).group(1))
    pop = int(re.search(r"population: (\d+)", b).group(1))
    region = re.search(r"region: '([a-z-]+)'", b).group(1)
    out.append(dict(id=cid, plate=int(plate), name=name, path=rnd(path),
                    cx=round(float(cx), 1), cy=round(float(cy), 1), nb=nb, pop=pop, region=region))
out.sort(key=lambda o: o["plate"])
json.dump(out, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "il", sum(len(o["path"]) for o in out), "karakter yol")
print(sorted({o["region"] for o in out}))
xs = [o["cx"] for o in out]; ys = [o["cy"] for o in out]
print(min(xs), max(xs), min(ys), max(ys))
