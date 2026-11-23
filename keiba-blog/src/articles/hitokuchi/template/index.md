---
title: "馬名"
englishName: "Sample Horse"
date: "2025-01-01"
description: "愛馬日記の要約（meta description に使用）"
sex: "牡"
clubId: "shadai"
stable: "美浦・サンプル厩舎"
prizeMan: 0
className: "未登録"
record: "—"
birthDate: "2025-01-01"
breeder: "サンプルファーム"
rearingFarm: "サンプル育成牧場"
coatColor: "鹿毛"
recruitPriceMan: 2000
sharePriceMan: 2
pedigree:
  sire:
    name: "サンプル父"
    color: "鹿毛"
    sire:
      name: "サンプル父父"
      color: "栗毛"
      sire:
        name: "サンプル父父父"
        color: "青鹿毛"
        sire:
          name: "サンプル父父父父"
          color: "黒鹿毛"
          sire:
            name: "サンプル父父父父父"
          dam:
            name: "サンプル父父父父母"
        dam:
          name: "サンプル父父父母"
          color: "鹿毛"
          sire:
            name: "サンプル父父父母父"
          dam:
            name: "サンプル父父父母母"
      dam:
        name: "サンプル父父母"
        color: "栗毛"
        sire:
          name: "サンプル父父母父"
          color: "栗毛"
          sire:
            name: "サンプル父父母父父"
          dam:
            name: "サンプル父父母父母"
        dam:
          name: "サンプル父父母母"
          color: "栗毛"
          sire:
            name: "サンプル父父母母父"
          dam:
            name: "サンプル父父母母母"
    dam:
      name: "サンプル父母"
      color: "栗毛"
      sire:
        name: "サンプル父母父"
        color: "栗毛"
        sire:
          name: "サンプル父母父父"
          color: "黒鹿毛"
          sire:
            name: "サンプル父母父父父"
          dam:
            name: "サンプル父母父父母"
        dam:
          name: "サンプル父母父母"
          color: "栗毛"
          sire:
            name: "サンプル父母父母父"
          dam:
            name: "サンプル父母父母母"
      dam:
        name: "サンプル父母母"
        color: "黒鹿毛"
        sire:
          name: "サンプル父母母父"
          color: "鹿毛"
          sire:
            name: "サンプル父母母父父"
          dam:
            name: "サンプル父母母父母"
        dam:
          name: "サンプル父母母母"
          color: "芦毛"
          sire:
            name: "サンプル父母母母父"
          dam:
            name: "サンプル父母母母母"
  dam:
    name: "サンプル母"
    color: "黒鹿毛"
    sire:
      name: "サンプル母父"
      color: "黒鹿毛"
      sire:
        name: "サンプル母父父"
        color: "鹿毛"
        sire:
          name: "サンプル母父父父"
          color: "鹿毛"
          sire:
            name: "サンプル母父父父父"
          dam:
            name: "サンプル母父父父母"
        dam:
          name: "サンプル母父父母"
          color: "栗毛"
          sire:
            name: "サンプル母父父母父"
          dam:
            name: "サンプル母父父母母"
      dam:
        name: "サンプル母父母"
        color: "黒鹿毛"
        sire:
          name: "サンプル母父母父"
          color: "栗毛"
          sire:
            name: "サンプル母父母父父"
          dam:
            name: "サンプル母父母父母"
        dam:
          name: "サンプル母父母母"
          color: "鹿毛"
          sire:
            name: "サンプル母父母母父"
          dam:
            name: "サンプル母父母母母"
    dam:
      name: "サンプル母母"
      color: "青鹿毛"
      sire:
        name: "サンプル母母父"
        color: "栗毛"
        sire:
          name: "サンプル母母父父"
          color: "青鹿毛"
          sire:
            name: "サンプル母母父父父"
          dam:
            name: "サンプル母母父父母"
        dam:
          name: "サンプル母母父母"
          color: "鹿毛"
          sire:
            name: "サンプル母母父母父"
          dam:
            name: "サンプル母母父母母"
      dam:
        name: "サンプル母母母"
        color: "鹿毛"
        sire:
          name: "サンプル母母母父"
          color: "鹿毛"
          sire:
            name: "サンプル母母母父父"
          dam:
            name: "サンプル母母母父母"
        dam:
          name: "サンプル母母母母"
          color: "栗毛"
          sire:
            name: "サンプル母母母母父"
          dam:
            name: "サンプル母母母母母"
photos:
  # マスターは media-master/hitokuchi/{出生年度}/{clubId}/{bamei}/ に置く。紹介は profile/、日記は {YYYY-MM-DD}/。
  # ビルドが public/images/hitokuchi/ に WebP を書く。src は公開用のサイトルートパス。
  # 例: ファイル media-master/hitokuchi/2025/shadai/sample-horse/profile/body.jpg
  #     src: "/images/hitokuchi/2025/shadai/sample-horse/profile/body.webp"
  # src 未設定時はプレースホルダ（alt）を表示する。複数枚はスライドショーになる。
  # 書き出し手順: doc/manual/hitokuchi-photos.md（マスターは JPEG/PNG。公開用は WebP quality 85、2400x1600 以内）
  - alt: "写真の説明"
    caption: "キャプション（任意）"
    # src: "/images/hitokuchi/2025/shadai/sample-horse/profile/body.webp"
  - alt: "2枚目の写真の説明"
    caption: "キャプション（任意）"
    # src: "/images/hitokuchi/2025/shadai/sample-horse/profile/paddock.webp"
---
