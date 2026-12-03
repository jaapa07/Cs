#!/usr/bin/env bash
# Importa assets CC0 (Quaternius, Kenney, ambientCG, OpenGameArt) dos espelhos do GitHub
# para public/assets, convertendo e comprimindo. Fontes em ../src_assets (ver ASSET_REPORT.md).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${SRC_ASSETS:-$ROOT/../src_assets}"
OUT="$ROOT/public/assets"
GT="$ROOT/node_modules/.bin/gltf-transform"
QS="$SRC/qs/public/glb"
FA="$SRC/fa"
QP="$FA/FreeModels by Quaternius[Patreon]"
CROWD="$SRC/HamaDler_sami-park-mayhem/assets/characters/crowd"
AUD="$SRC/HamaDler_sami-park-mayhem/assets/audio"
TEX="$SRC/itz019_tls-textures"
TMP="$(mktemp -d)"
mkdir -p "$OUT"/models/{characters,weapons,props,vehicles,buildings} "$OUT"/textures "$OUT"/sfx "$OUT"/music

opt() { # $1 in (gltf/glb) $2 out.glb
  "$GT" copy "$1" "$TMP/a.glb" >/dev/null
  "$GT" prune "$TMP/a.glb" "$TMP/b.glb" >/dev/null
  "$GT" dedup "$TMP/b.glb" "$TMP/c.glb" >/dev/null
  "$GT" meshopt "$TMP/c.glb" "$2" --level medium >/dev/null
}
fbx() { # $1 fbx $2 out.glb [--anims]
  node "$ROOT/tools/fbx2glb.mjs" "$1" "$TMP/f.glb" ${3:-} >/dev/null
  opt "$TMP/f.glb" "$2"
}

echo "== personagens (Ultimate Modular Men/Women, com 24 animações)"
for n in Swat Punk Worker Casual_Hoodie Casual_2 Suit Farmer Beach Adventurer; do opt "$CROWD/men/$n.gltf" "$OUT/models/characters/m_${n,,}.glb"; done
for n in Soldier Casual Formal Punk Worker Adventurer; do opt "$CROWD/women/$n.gltf" "$OUT/models/characters/w_${n,,}.glb"; done

echo "== armas"
for n in Rifle Pistol P90 Shotgun SniperRifle Revolver; do fbx "$QP/FPS/Animated FPS Guns - Jun 2018/FBX/$n.fbx" "$OUT/models/weapons/fp_${n,,}.glb" --anims; done
for n in AR_1 AR_2 AR_3 AR_4 AR_5 AR_6 SMG_1 SMG_2 Sniper_1 Sniper_2 Sniper_3 Pistol_1 Pistol_2 Pistol_3 Grenade_1 Grenade_2 Grenade_3 Sight_1 Sight_2; do opt "$QS/modular_sci_fi_guns_pack/$n.glb" "$OUT/models/weapons/sf_${n,,}.glb"; done
for n in Knife Shotgun_1 Shotgun_ShortStock Pistol_1 Pistol_2 Revolver_1 Revolver_2; do opt "$QS/survival_pack/$n.glb" "$OUT/models/weapons/sv_${n,,}.glb"; done

echo "== props"
for n in AC AC_Side AC_Stacked Antenna_1 Antenna_2 Cable_Long Cable_Thick Computer Computer_Large Door Fence Lever Light_Square Light_Street_1 Light_Street_2 Lootbox Pipe_1 Pipe_2 Pipe_Corner Pipe_Corner_2 Platform_2x2 Platform_4x2 Platform_4x4 Rail_Long Rail_Short Sign_1 Sign_2 Sign_3 Sign_Corner_Hazard Support Support_Long Support_Short TV_1 TV_2 Tank; do opt "$QS/cyberpunk_pack/$n.glb" "$OUT/models/props/cp_${n,,}.glb"; done
for n in Sign_NoParking Sign_Stop Sign_Triangle Streetlight_Double Streetlight_Single TrafficLight TrafficLight_2; do opt "$QS/street_pack/$n.glb" "$OUT/models/props/st_${n,,}.glb"; done
for n in Backpack FirstAidKit GasCan PropaneTank Radio Tent Trashcan Bonfire WoodLog Can_Red; do opt "$QS/survival_pack/$n.glb" "$OUT/models/props/sv_${n,,}.glb"; done
K="$FA/Kenny NL Assets/Furniture Pack (1.0)/Models"
for n in bench chair chairDesk desk deskCorner table tableRound computerScreen computerKeyboard bookcaseOpen cardboardBoxClosed cardboardBoxOpen kitchenFridge loungeSofa loungeChair pottedPlant plantSmall1 trashcan televisionModern speaker sideTable stoolBar lampSquareCeiling bedSingle radio; do fbx "$K/$n.fbx" "$OUT/models/props/kn_${n,,}.glb"; done

echo "== veículos"
for n in Tank Tank2 Tank3; do opt "$QS/tank_pack/$n.glb" "$OUT/models/vehicles/${n,,}.glb"; done
for n in Cop Cop_SUV NormalCar1 NormalCar2 SUV Taxi; do fbx "$QP/Vehicles/Realistic Car Pack - Nov 2018/FBX/$n.fbx" "$OUT/models/vehicles/car_${n,,}.glb"; done
for n in Bus Ambulance TrafficCone; do fbx "$QP/Vehicles/Public Transport Pack - Feb 2017/FBX/$n.fbx" "$OUT/models/vehicles/pt_${n,,}.glb"; done
for n in CargoTrain_Container CargoTrain_Front CargoTrain_Wagon HighSpeed_Front HighSpeed_Wagon RailwayTrack_Straight; do fbx "$QP/Vehicles/Train Pack - April 2019/FBX/$n.fbx" "$OUT/models/vehicles/tr_${n,,}.glb"; done
fbx "$QP/Vehicles/Airplane pack - Jan 2017/FBX/Commercial Airplane.fbx" "$OUT/models/vehicles/air_commercial.glb"
fbx "$QP/Vehicles/Airplane pack - Jan 2017/FBX/Private plane.fbx" "$OUT/models/vehicles/air_private.glb"
fbx "$QP/Vehicles/Airplane pack - Jan 2017/FBX/Military Airplane.fbx" "$OUT/models/vehicles/air_military.glb"

echo "== construções"
for f in "$QS"/buildings_pack_3/*.glb; do b=$(basename "$f" .glb); opt "$f" "$OUT/models/buildings/b_${b,,}.glb"; done

echo "== texturas (ambientCG, CC0) -> 1024px JPG"
for t in sidewalk_concrete street_asphalt street_asphalt_wet wall_brick wall_plaster_dirty metal_rusty_paint hospital_floor hospital_small_tiles hospital_wall_tiles; do
  mkdir -p "$OUT/textures/$t"
  for k in Color NormalGL Roughness Metalness; do
    s=$(ls "$TEX/${t}_$k".* 2>/dev/null | head -1 || true); [ -z "$s" ] && continue
    convert "$s" -resize 1024x1024\> -quality 86 "$OUT/textures/$t/${k,,}.jpg"
  done
done

echo "== áudio (CC0) -> OGG"
for f in pistol_shot rifle_shot sniper_shot dry_fire reload_pistol reload_rifle reload_sniper step_grass_0 step_grass_1 step_grass_2 step_path_0 step_path_1 step_path_2 ui_click ui_close ui_confirm ui_error ui_hover ui_open wave_clear wave_start weapon_equip player_hit melee_swing_0 melee_swing_1 roll_whoosh; do
  ffmpeg -loglevel error -y -i "$AUD/$f.wav" -c:a libvorbis -q:a 4 "$OUT/sfx/$f.ogg"
done
for f in "$FA/Kenny NL Assets/KenShooter (Unity 1.0)/Assets/Resources/Audio/"*.ogg; do cp "$f" "$OUT/sfx/ks_$(basename "$f")"; done
ffmpeg -loglevel error -y -i "$AUD/empty_city.ogg" -c:a libvorbis -q:a 3 "$OUT/music/empty_city.ogg"
cp "$AUD/KENNEY_IMPACT_LICENSE.txt" "$AUD/KENNEY_INTERFACE_LICENSE.txt" "$OUT/sfx/"
rm -rf "$TMP"
echo "pronto"; du -sh "$OUT"/*
