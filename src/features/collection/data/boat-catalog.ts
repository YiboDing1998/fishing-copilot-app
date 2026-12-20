import type { BoatType } from '@/services/api/gear';

/** A boat maker in the add-boat picker and its well-known models of one type of boat. */
export type BoatBrand = { name: string; models: string[] };

/**
 * Boats sold in the US, by the garage's five boat types, for picking a boat instead of naming it. Model or series names
 * only, no model years or trim levels (makers rename those every season). A boat that is not here is added as
 * "other" and shows as its type. Static on purpose (about 60 makers): move it to the server once it needs updates
 * without an app release.
 */
export const BOAT_BRANDS: Record<BoatType, BoatBrand[]> = {
  bass: [
    { name: 'Tracker', models: ['Bass Tracker Classic XL', 'Pro 170', 'Pro Team 175 TXW', 'Pro Team 190 TX', 'Pro Team 195 TXW'] },
    { name: 'Ranger', models: ['Z518', 'Z519', 'Z520R', 'Z521R', 'RT178', 'RT188', 'RT198P'] },
    { name: 'Nitro', models: ['Z17', 'Z18', 'Z19', 'Z20', 'Z21'] },
    { name: 'Skeeter', models: ['ZX150', 'ZX200', 'ZXR 20', 'ZXR 21', 'FXR 20', 'FXR 21'] },
    { name: 'Triton', models: ['179 TRX', '18 TRX', '19 TRX', '20 XP', '21 XP'] },
    { name: 'Phoenix', models: ['818 Pro', '819 Pro', '20 XE', '21 XE', '921 Elite'] },
    { name: 'Bass Cat', models: ['Pantera', 'Sabre', 'Caracal', 'Cougar', 'Puma', 'Lynx'] },
    { name: 'Caymas', models: ['CX 18', 'CX 19', 'CX 20', 'CX 21'] },
    { name: 'Vexus', models: ['AVX 1880', 'AVX 1980', 'AVX 2080', 'VX 20', 'VX 21'] },
    { name: 'Lund', models: ['Renegade 1775', 'Renegade 1875', 'Pro-V Bass 1875 XS', 'Pro-V Bass 2075 XS'] },
    { name: 'Lowe', models: ['Stinger 175', 'Stinger 188', 'Stinger 198', 'Skorpion'] },
    { name: 'Xpress', models: ['H17', 'H18', 'H20 Bass', 'X19 Pro', 'X21 Pro'] },
    { name: 'Crestliner', models: ['PT 18', 'PT 20', 'XF 189'] },
    { name: 'Bullet', models: ['21 XRS', '21 SST', '21 XST'] },
  ],
  jon: [
    { name: 'Tracker', models: ['Grizzly 12 Jon', 'Grizzly 14 Jon', 'Grizzly 15 Jon', 'Grizzly 1648', 'Grizzly 1754', 'Grizzly 1860', 'Grizzly 2072'] },
    { name: 'Lowe', models: ['L1032', 'L1236', 'L1436', 'L1448', 'L1648', 'Roughneck 1650', 'Roughneck 1760', 'Roughneck 1860'] },
    { name: 'Lund', models: ['Jon 1040', 'Jon 1236', 'Jon 1436', 'Jon 1448', 'Jon 1648'] },
    { name: 'Crestliner', models: ['1040 CR Jon', '1236 CR Jon', '1436 CR Jon', '1648 CR Jon', 'Retriever 1756', 'Retriever 1860'] },
    { name: 'Alumacraft', models: ['1036 Jon', '1236 Jon', '1436 Jon', '1448 Jon', 'MV 1648', 'MV 1860'] },
    { name: 'G3', models: ['1036 Jon', '1236 Jon', '1436 Jon', '1448 Jon', 'Gator Tough 1548', 'Gator Tough 1756', 'Gator Tough 1860'] },
    { name: 'War Eagle', models: ['436', '542', '648', '754', '860', 'Blackhawk'] },
    { name: 'SeaArk', models: ['1448 MV', '1652 MV', '1860 MV', '1872 MV', '2072 MV'] },
    { name: 'Xpress', models: ['1546', '1650', '1750', '1860'] },
    { name: 'Sun Dolphin', models: ['American 12'] },
  ],
  kayak: [
    { name: 'Hobie', models: ['Mirage Outback', 'Mirage Pro Angler 12', 'Mirage Pro Angler 14', 'Mirage Passport 10.5', 'Mirage Passport 12', 'Mirage Compass', 'Mirage Lynx'] },
    { name: 'Old Town', models: ['Sportsman 106', 'Sportsman 120', 'Sportsman PDL 106', 'Sportsman PDL 120', 'Sportsman AutoPilot 120', 'Sportsman AutoPilot 136', 'BigWater PDL 132', 'Topwater 120'] },
    { name: 'Wilderness Systems', models: ['Tarpon 105', 'Tarpon 120', 'Radar 115', 'Radar 135', 'A.T.A.K. 120', 'A.T.A.K. 140', 'Recon 120'] },
    { name: 'Native Watercraft', models: ['Slayer Propel 10', 'Slayer Propel Max 12.5', 'Titan Propel 10.5', 'Titan Propel 12', 'Falcon 11'] },
    { name: 'Bonafide', models: ['EX123', 'RS117', 'SS107', 'SS127', 'P127'] },
    { name: 'Jackson', models: ['Coosa FD', 'Big Rig FD', 'Knarr FD', 'Bite Angler', 'Yupik'] },
    { name: 'Perception', models: ['Pescador Pro 10', 'Pescador Pro 12', 'Pescador Pilot 12', 'Outlaw 11.5'] },
    { name: 'NuCanoe', models: ['Frontier 12', 'Unlimited', 'Flint', 'Pursuit'] },
    { name: 'Pelican', models: ['Catch Classic 100', 'Catch Mode 110', 'Catch 130 HyDryve II', 'Sentinel 100X Angler'] },
    { name: 'Vibe', models: ['Yellowfin 100', 'Yellowfin 120', 'Sea Ghost 110', 'Sea Ghost 130', 'Shearwater 125'] },
    { name: 'FeelFree', models: ['Lure 10', 'Lure 11.5', 'Lure 13.5', 'Moken 10', 'Moken 12.5'] },
    { name: 'Ascend', models: ['10T', '12T', '133X Tournament'] },
    { name: 'Lifetime', models: ['Tamarack Angler 100', 'Teton Angler', 'Yukon Angler'] },
    { name: 'Sun Dolphin', models: ['Journey 10 SS', 'Journey 12 SS', 'Boss 12 SS'] },
    { name: 'NRS', models: ['Pike'] },
  ],
  canoe: [
    { name: 'Old Town', models: ['Discovery 119 Solo Sportsman', 'Discovery 133', 'Discovery 158', 'Discovery 169', 'Saranac 146', 'Saranac 160', 'Penobscot 164', 'Penobscot 174', 'Guide 147', 'Guide 160'] },
    { name: 'Wenonah', models: ['Fisherman', 'Kingfisher', 'Adirondack', 'Aurora', 'Spirit II', 'Boundary Waters', 'Minnesota II', 'Prism', 'Wilderness'] },
    { name: 'Nova Craft', models: ['Prospector 15', 'Prospector 16', 'Prospector 17', 'Pal', 'Bob Special', 'Fox 14 Solo'] },
    { name: 'Grumman', models: ["12'9\" Solo", "15' Double-Ender", "17' Double-Ender", "16' Square Stern", "19' Square Stern"] },
    { name: 'Mad River', models: ['Adventure 14', 'Adventure 16', 'Explorer 16', 'Journey 156', 'Journey 167'] },
    { name: 'Esquif', models: ['Prospecteur 15', 'Prospecteur 16', 'Prospecteur 17', 'Adirondack', 'Heron', 'Echo'] },
    { name: 'Northstar', models: ['Northwind 16', 'Northwind 17', 'Northwind Solo', 'Polaris', 'B16', 'Phoenix'] },
    { name: 'Swift', models: ['Prospector 14', 'Prospector 16', 'Keewaydin 15', 'Keewaydin 16', 'Algonquin 16'] },
    { name: 'Sportspal', models: ['S-12', 'S-14', 'X-13 Wide Transom'] },
    { name: 'Sun Dolphin', models: ['Scout 14 SS', 'Mackinaw 15.6 SS'] },
    { name: 'Pelican', models: ['15.5'] },
    { name: 'Lifetime', models: ['Kodiak 130'] },
  ],
  rowboat: [
    { name: 'Gig Harbor Boat Works', models: ["8' Nisqually", "10' Navigator", "12' Point Defiance", "14' Whitehall", "16' Melonseed", "17' Salish Voyager"] },
    { name: 'Whitehall Rowing & Sail', models: ['Classic Whitehall Spirit 14', 'Classic Whitehall Spirit 17', 'Solo 14', 'Tango 17'] },
    { name: 'Adirondack Guideboat', models: ["15' Guideboat", "12' Vermont Fishing Dory", "12' Vermont Packboat"] },
    { name: 'Chesapeake Light Craft', models: ['Skerry', 'Chester Yawl', 'Northeaster Dory', 'Annapolis Wherry'] },
    { name: 'Stewart River Boatworks', models: ['Fishdance', 'Good Skiff'] },
    { name: 'Walker Bay', models: ['Walker Bay 8', 'Walker Bay 10'] },
    { name: 'Lund', models: ['A-12', 'A-14', 'WC-12', 'WC-14', 'WC-16'] },
    { name: 'Alumacraft', models: ['T-12V', 'T-14V', 'V-14', 'V-16'] },
    { name: 'Smoker Craft', models: ['Alaskan 12', 'Alaskan 13', 'Alaskan 15', 'Big Fish 14', 'Big Fish 16'] },
    { name: 'Lowe', models: ['V1260', 'V1460', 'V1467W', 'V1668W'] },
    { name: 'Crestliner', models: ['1257 Outreach', '1457 Outreach', '1467 Outreach', '1657 Outreach'] },
    { name: 'Porta-Bote', models: ["Alpha 8'", "Alpha 10'", "Alpha 12'", "Alpha 14'"] },
  ],
};
