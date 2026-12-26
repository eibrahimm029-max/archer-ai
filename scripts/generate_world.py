import json
from pathlib import Path

nations_raw = [
    ("Aronia", "অ্যারোনিয়া", "সবুজ কৃষি ও চা-বাগান"),
    ("Velora", "ভেলোরা", "উপকূলীয় মৎস্য ও বন্দর"),
    ("Surjadesh", "সূর্যদেশ", "সৌরশক্তি গ্রিড"),
    ("Maridia", "মারিদিয়া", "মুক্তা ও সামুদ্রিক বাণিজ্য"),
    ("Koralis", "কোরালিস", "প্রবাল গবেষণা ও পর্যটন"),
    ("Nuvora", "নুভোরা", "আকাশপথ ও এভিয়েশন হাব"),
    ("Talanor", "তালানর", "লোহা ও ভারী শিল্প"),
    ("Zoravia", "জোরাভিয়া", "মসলা ও খাদ্য প্রক্রিয়াজাতকরণ"),
    ("Bhanupur", "ভানুপুর", "হস্তশিল্প ও বয়ন"),
    ("Elorim", "এলোরিম", "বনজ সম্পদ ও কাঠ"),
    ("Calypsa", "ক্যালিপসা", "দ্বীপ-পর্যটন ও ফেরি"),
    ("Dhoron", "ধরন", "ধান ও নদী-সেচ"),
    ("Virelia", "ভিরেলিয়া", "ওষুধ ও বায়ো-ল্যাব"),
    ("Solaria", "সোলারিয়া", "মরু-সৌর খামার"),
    ("Meghraj", "মেঘরাজ", "জলবিদ্যুৎ ও বাঁধ"),
    ("Orinthia", "অরিনথিয়া", "পাখি অভয়ারণ্য ও ইকো-পার্ক"),
    ("Puranva", "পুরানভা", "প্রত্নতত্ত্ব ও জাদুঘর"),
    ("Nexora", "নেক্সোরা", "সফটওয়্যার ও ডেটা সেন্টার"),
    ("Samudrik", "সামুদ্রিক", "জাহাজ নির্মাণ ডক"),
    ("Halcyon", "হ্যালসিয়ন", "স্বাস্থ্যসেবা ও রিসোর্ট"),
    ("Kalyana", "কল্যাণা", "সমবায় ব্যাংক ও ক্ষুদ্রঋণ"),
    ("Brishti", "বৃষ্টিদেশ", "চা, বাঁশ ও বর্ষা-কৃষি"),
    ("Montara", "মন্টারা", "পাহাড়ি সুড়ঙ্গ ও রোপওয়ে"),
    ("Vayugram", "বায়ুগ্রাম", "বায়ুকল ও আবহাওয়া কেন্দ্র"),
    ("Alokpur", "আলোকপুর", "আলোকসজ্জা ও ইলেকট্রনিক্স"),
    ("Zephyra", "জেফাইরা", "পালতোলা নৌকা ও উপকূল"),
    ("Indralok", "ইন্দ্রলোক", "মহাকাশ পর্যবেক্ষণ"),
    ("Ravinda", "রবিন্দা", "চলচ্চিত্র ও সংস্কৃতি"),
    ("Tharovia", "থারোভিয়া", "খনিজ লবণ ও কাচ"),
    ("Nilgiri", "নীলগিরি", "ভেষজ ও পাহাড়ি বাগান"),
    ("Ostara", "ওস্তারা", "পুষ্পচাষ ও রপ্তানি"),
    ("Padmaban", "পদ্মবন", "জলাভূমি ও মধু সংগ্রহ"),
    ("Qorinth", "করিন্থ", "মার্বেল ও ভাস্কর্য"),
    ("Rupnagar", "রূপনগর", "রৌপ্য ও গহনা শিল্প"),
    ("Silvanor", "সিলভানর", "টেকসই বনায়ন"),
    ("Tapoban", "তপোবন", "শিক্ষা ও গবেষণা নগরী"),
    ("Udayan", "উদয়ন", "উদ্ভিদ উদ্যান ও বীজ ব্যাংক"),
    ("Varuna", "বরুণা", "গভীর সমুদ্র অনুসন্ধান"),
    ("Westoria", "ওয়েস্টোরিয়া", "রেল ও পণ্য করিডর"),
    ("Xandor", "জ্যান্ডর", "রোবটিক্স ও অটোমেশন"),
    ("Yamuna", "যমুনাদেশ", "নদী-বন্দর ও সার"),
    ("Zephiran", "জেফিরান", "লজিস্টিকস ও গুদাম"),
    ("Agnipath", "অগ্নিপথ", "ভূ-তাপীয় শক্তি"),
    ("Chandrapur", "চন্দ্রপুর", "মৃৎশিল্প ও টেরাকোটা"),
    ("Dipanjal", "দীপাঞ্জল", "নৌ-বাতিঘর ও উদ্ধার কেন্দ্র"),
    ("Eshania", "ঈশানিয়া", "সীমান্ত বাণিজ্য কেন্দ্র"),
    ("Phulbari", "ফুলবাড়ি", "ফল ও উদ্যানপালন"),
    ("Gaganpur", "গগনপুর", "ড্রোন ও কার্গো হাব"),
    ("Himachol", "হিমাচল", "হিমায়িত পানি ও পর্যটন"),
    ("Janapad", "জনপদ", "ইউনিয়ন ও থানা মডেল প্রশাসন"),
]

master = {
    "id": "bs-01",
    "rank": 1,
    "name": "Sun City • BS",
    "code": "BS",
    "isMasterControl": True,
    "modernityLevel": 100,
    "sizeMultiplier": 3.0,
    "specialty": "কেন্দ্রীয় কন্ট্রোল, আন্তর্জাতিক সদর দপ্তর, মেট্রো-বন্দর ও স্মার্ট সিটি",
    "tiers": ["state", "thana", "union"],
}

nations = [master]
layers = {
    "bs-01": {
        "trees": [{"id": "bs-t1", "x": 140, "y": 210, "canCut": True, "canReplant": True}],
        "bridges": [{"id": "bs-b1", "name": "সুর্য মেগা ব্রিজ", "type": "bridge", "status": "active"}],
        "culverts": [{"id": "bs-c1", "name": "কেন্দ্রীয় পুল", "type": "culvert", "status": "active"}],
        "vessels": [
            {"id": "bs-v1", "name": "BS-01 মেট্রো জাহাজ", "type": "ship", "operatorRole": "Captain"},
            {"id": "bs-v2", "name": "BS-Air এয়ারবাস", "type": "airplane", "operatorRole": "Pilot"},
        ],
        "shops": [
            {"id": "bs-s1", "name": "BS সেন্ট্রাল মার্কেট", "category": "market"},
            {"id": "bs-s2", "name": "BS টেক ও ইঞ্জিনিয়ারিং হাব", "category": "engineering"},
        ],
        "projects": [],
    }
}

for idx, (en, bn, specialty) in enumerate(nations_raw, start=2):
    nid = f"intl-{idx:02d}"
    nations.append({
        "id": nid,
        "rank": idx,
        "name": en,
        "nameBn": bn,
        "code": f"N{idx:02d}",
        "isMasterControl": False,
        "modernityLevel": 55 + (idx % 25),
        "sizeMultiplier": 1.0,
        "specialty": specialty,
        "tiers": ["state", "thana", "union"],
    })
    layers[nid] = {
        "trees": [{"id": f"{nid}-t1", "x": 50 + idx, "y": 80 + idx, "canCut": True, "canReplant": True}],
        "bridges": [{"id": f"{nid}-b1", "name": f"{bn} সেতু", "type": "bridge", "status": "active"}],
        "culverts": [{"id": f"{nid}-c1", "name": f"{bn} পুল", "type": "culvert", "status": "active"}],
        "vessels": [{"id": f"{nid}-v1", "name": f"{bn} নৌকা", "type": "boat", "operatorRole": "Boatman"}],
        "shops": [{"id": f"{nid}-s1", "name": f"{bn} বাজার", "category": "shop"}],
        "projects": [],
    }

out_dir = Path("android-app/app/src/main/assets/world")
(out_dir / "nations.json").write_text(json.dumps({"nations": nations}, ensure_ascii=False, indent=2), encoding="utf-8")
(out_dir / "map_layers.json").write_text(json.dumps({"layers": layers}, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Generated {len(nations)} nations (1 master + 50 international).")
