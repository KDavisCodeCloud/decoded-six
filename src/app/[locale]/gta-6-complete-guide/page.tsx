import type { Metadata } from 'next'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { NewsletterSignup } from '@/components/NewsletterSignup'
import { ArticleMarkdown } from '@/components/shared/ArticleMarkdown'
import { unlocalizedAlternates } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "GTA 6 Complete Guide: Story, Money, Cars, Weapons & Map",
    description:
      "The GTA 6 hub: chapters and missables, money, rare cars, unique weapons, collectibles, trophies and the Leonida map, each linked to its full guide.",
    alternates: unlocalizedAlternates('/gta-6-complete-guide'),
  }
}

// Post-launch hub (owner call 2026-12-29). Every fact here comes from the
// site's own indexed guides and each section links them, so this page is
// the spine of the internal link graph. Keep it in step when a hub changes.
const FAQ: { question: string; answer: string }[] = [
  {
    "question": "What platforms is GTA 6 on?",
    "answer": "PS5 and Xbox Series X/S. Launched November 19, 2026. No PC version has been confirmed by Rockstar."
  },
  {
    "question": "How long is GTA 6?",
    "answer": "Rob Nelson, Rockstar North co-studio head, completed the game in approximately 80 hours covering the story plus optional content. That is not a main-story-only figure. The campaign runs roughly 91 to 93 missions across five chapters."
  },
  {
    "question": "Does GTA 6 run at 60fps?",
    "answer": "No. Rockstar confirmed 30fps on all consoles at launch, including PS5 Pro. No 60fps mode exists at release."
  },
  {
    "question": "What money survives the end of Chapter 1?",
    "answer": "Only cash deposited in BuckMe Family Savings. Your carried cash, BuckMe checking balance, and the floorboard stash at Jason's Key Lento house are all wiped when Tourist Trap completes. Deposit before you touch that mission marker."
  },
  {
    "question": "What is the highest-paying robbery in GTA 6?",
    "answer": "The 8 large bank vaults, which unlock at the end of Chapter 4 through the optional mission That's Where The Money Is. Each pays between $65,000 and $205,000 depending on the branch and drops an instant 4-star wanted level. They are repeatable."
  },
  {
    "question": "Are there missable weapons in GTA 6?",
    "answer": "Yes. Donnie's H&L .38 pistol is the only confirmed missable unique weapon. Miss the trunk before the car burns and it is gone permanently. Every other unique variant is available in free roam after the story."
  },
  {
    "question": "How many trophies does GTA 6 have?",
    "answer": "55 trophies on PS5. The Platinum is called Vice Got a Price! and requires every other trophy. Estimated time to Platinum is about 200 hours. On Xbox there are 55 achievements and 1,000 total Gamerscore."
  },
  {
    "question": "What is the GTA 6 install size?",
    "answer": "212GB on PS5. That is roughly 26% of the base PS5's usable drive. A 2TB NVMe SSD is the practical fix if you have other large games installed."
  }
]

const BODY = `
This page is the central hub for GTA 6 on DecodedSix. It covers the story structure, every money method by chapter, weapons, collectibles, wanted level mechanics, trophies, and the Leonida map. Each section links the relevant guide so you can go deeper without hunting. If you are mid-session and need a specific answer fast, use the section headers to jump straight there.

---

## Start Here

GTA 6 launched November 19, 2026 on PS5 and Xbox Series X|S. It is a single-player story mode game. Standard Edition is $79.99. Ultimate Edition is $99.99.

The campaign runs across five chapters and runs to roughly 91 to 93 missions. Rockstar North co-studio head Rob Nelson completed the game in approximately 80 hours, covering the main story plus optional content with narrative consequences. That is not a main-story-only figure.

The install size is 212GB on PS5. That is roughly 26% of the base console's usable drive. If you have other large titles installed, you will need to clear space before you play.

| Spec | Detail |
|---|---|
| Platforms | PS5, Xbox Series X/S |
| Launch date | November 19, 2026 |
| Standard Edition | $79.99 |
| Ultimate Edition | $99.99 |
| Install size | 212GB (PS5) |
| Frame rate | 30fps on all consoles at launch |
| Campaign length | About 91 to 93 missions across 5 chapters |
| Rob Nelson playthrough | About 80 hours (story plus optional content) |

Rockstar confirmed 30fps on all consoles at launch, including PS5 Pro. No 60fps mode exists at release. The PS5 Pro delivers PSSR upscaling and Pro-exclusive ray-traced shadows, but the frame rate target is identical across hardware.

- [GTA 6 FPS Explained: 30fps at Launch, What That Means, and Whether 60fps Is Coming](/news/gta-6-fps-30fps-launch-60fps-explained)
- [GTA 6 Length: 80-Hour Figure Explained](/guides/how-long-is-gta-6-80-hour-playtime-explained)
- [GTA 6 on PS5 Pro: Is the $899 Upgrade Worth It?](/news/gta-6-ps5-pro-worth-it-performance-upgrade)
- [GTA 6 Storage: How Much SSD Space You Need on PS5](/guides/best-ssd-for-gta-6-ps5)

---

## Story, Chapters and Missables

The campaign is split into five chapters. Chapter 1 opens with a mission titled Prologue. By chapter, the mission counts are 22, 13, 26, 25 and 7. The story follows Jason Duval and Lucia Caminos. Dylan Rourke plays Jason. Manni L. Perez plays Lucia. Rockstar named both in the official credits on launch day.

**Points of no return:**

| Chapter | Point of No Return | Key prep |
|---|---|---|
| 1 | Tourist Trap (Mission 20 of 22) | Balcony meditation, Shirley's side jobs, bank your cash |
| 2 | Checking Out | Requires $15,000 saved, all Chapter 2 mains done |
| 3 | The Cartel Heist | Race Against Yago (timed, pays $3,800) must be done first |

GTA 6 has no mission replay. Once a chapter finale fires, everything inside that chapter is locked out permanently.

Two things matter most for completionists. The balcony meditation at Jason's house in Chapter 1 is the only potentially missable trophy step, and two cards in the Port Gellhorn and Ambrosia collectible set close for good when Checking Out completes.

- [GTA 6 Story Structure: Choices, Endings, and Why This Game Rewards Replaying](/news/gta-6-story-structure-choices-endings-replay)
- [GTA 6 Points of No Return: Every Missable by Chapter](/guides/gta-6-points-of-no-return-missables)
- [GTA 6 Chapter 1 Missables: Do This Before Tourist Trap](/guides/gta-6-chapter-1-missables-tourist-trap)
- [GTA 6 Chapter 2 Missables: Do This Before Checking Out](/guides/gta-6-chapter-2-missables-checking-out)
- [GTA 6 Chapter 3 Missables: Before The Cartel Heist](/guides/gta-6-chapter-3-missables)
- [GTA 6 Voice Actors: Who Plays Jason and Lucia](/news/gta-6-voice-actors-jason-lucia-confirmed)
- [GTA 6 Characters: Every Confirmed Name and Role](/guides/gta-6-characters-every-confirmed-name-role-detail)
- [GTA 6 Safe Houses Explained: More Than Just a Save Point](/news/gta-6-safe-houses-explained)

---

## Making Money and Robberies

Money is required to advance the main story. Robbery is a progression system. You start at convenience stores and climb to bank vaults worth up to $205,000. Jason and Lucia are the operation. There is no hired crew of gunmen, drivers, and hackers.

**Unlock order by chapter:**

| Chapter | Method unlocked |
|---|---|
| 1 | Store stick-ups |
| 2 | Pawn shops (after Coffee Break), Moses car sales |
| 3 | Jewelry stores (after Boobie Time), small banks and payday loans (after Credit Check), Randy's Wish List |
| 4 | Pilot Pete drops ($12,000 first run, $20,000 per clean run after), large bank vaults (after That's Where The Money Is) |

The 8 large bank vaults are the highest single-job payouts in free roam. Each drops an instant 4-star wanted level and pays between $65,000 and $205,000 depending on the branch. They are repeatable.

One critical Chapter 1 rule: when Tourist Trap completes, your carried cash, your BuckMe checking balance, and the floorboard stash at Jason's Key Lento house are all wiped. Only money in BuckMe Family Savings survives. Deposit before you touch that mission marker.

The safe mechanic is the core risk-reward decision on most jobs. Blow it with explosives and you exit fast but lose some of the contents. Find the combination and you keep the full value, but every extra second inside raises the odds police arrive before you are out.

- [GTA 6 Money Guide: Best Methods by Chapter](/guides/gta-6-how-to-make-money)
- [GTA 6 Robberies: Every Type, Unlock & Payout](/guides/gta-6-robberies-guide)
- [GTA 6 Heists & Robberies: How the Full System Works](/guides/gta-6-heist-missions-guide)
- [GTA 6 Robbery System: Greed vs. Speed Is the Core Decision](/news/gta-6-robbery-system-greed-vs-speed-explained)
- [GTA 6 Bank Vault Robbery Guide: All 8 Vaults & Payouts](/guides/gta-6-large-bank-vault-robbery)
- [GTA 6 Jewelry Store Robbery Guide: Yasmani's Jobs](/guides/gta-6-jewelry-store-robbery-guide)
- [GTA 6 Pawn Shop Robbery Guide: Unlock, Safes & Payouts](/guides/gta-6-pawn-shop-robbery-guide)
- [GTA 6 Small Bank & Payday Loan Robbery Guide](/guides/gta-6-small-bank-payday-loan-robbery)
- [GTA 6: How to Sell Stolen Cars to Moses Watkins](/guides/gta-6-sell-stolen-cars-moses)
- [GTA 6 Pilot Pete Missions: Drops, Deadlines & Payouts](/guides/gta-6-pilot-pete-drops)
- [GTA 6 Kenton Treasure Locations: All Wrecks & Payouts](/guides/gta-6-treasure-diving-kenton)
- [GTA 6 Stash Bag Money Glitch: Still Working After 1.003](/guides/gta-6-stash-bag-money-glitch)
- [GTA 6 Phone Apps Explained: Buckme, Ride Me, Scooter Bros, and In-Game Social Media](/news/gta-6-phone-apps-buckme-ride-me-scooter-bros-explained)

---

## Cars: Rare, Free and Stolen

Randy's Wish List is the main vehicle side hustle. It unlocks in Chapter 3 when Randy hands you the Key Cloner. You steal specific high-end cars to order and deliver them intact. Pay scales with condition.

Three confirmed Wish List targets:

| Car | Location | Notes |
|---|---|---|
| Pegassi Infernus | Level 7, Crosstown Police Station car park | Chapter 3 required |
| Pegassi Vitello | Flamingo Pkwy villa garage, Waning Sands | Clone Key required |
| Gauntlet Hellfire | M7 junkyard, Hamlet | Randy's list |

The best free early steal is the Maibatsu Penumbra FF, a green tribute car parked in a villa garage on Vespucci Island. Free roam opens and it is yours. No story missions required, no special tools needed.

A stolen car is not yours until it is registered. Unregistered stolen cars cannot be called in through the Scooter Bros app. Registered cars can. Before the registration system unlocks, Jason's personal car is the only permanent vehicle you have.

- [GTA 6 Rare Car Locations: Every Supercar Spot](/guides/gta-6-rare-car-locations)
- [GTA 6 Free Rare Cars You Can Steal Early](/guides/gta-6-free-rare-cars-early)
- [GTA 6 Pegassi Infernus Location & How to Steal It](/guides/gta-6-pegassi-infernus-location)
- [GTA 6 Pegassi Vitello Location & How to Get It](/guides/gta-6-pegassi-vitello-location)
- [GTA 6 Car Registration & Trackers Explained](/guides/gta-6-car-registration-trackers)
- [GTA 6 Garages: Prices, Locations & How to Buy](/guides/gta-6-garages-guide)
- [GTA 6 Car Customization: Mod Shops & Pay 'n' Spray](/guides/gta-6-car-customization-mod-shops)
- [GTA 6 Ultimate Edition Cars: How to Claim Each One](/guides/gta-6-ultimate-edition-cars)
- [GTA 6 Hidden Car Controls & Driving Tips (PS5 & Xbox)](/guides/gta-6-hidden-car-controls-driving-tips)

---

## Weapons

GTA 6 has over 30 confirmed weapons. The carry system is a bigger departure from past Rockstar titles than the weapon count alone. Rockstar rebuilt how weapons are stored and customized, borrowing from Red Dead Redemption 2's inventory approach. You cannot bring everything to every job.

Unique variants are gold-marked guns with fixed attachments. Find them in the world, loot them from Illegal Operations, earn them in missions, or buy them as store exclusives. Pick one up once and it unlocks permanently for both Jason and Lucia. If it drops off your weapon wheel, retrieve it from the locker at any Ammu-Nation without returning to the original location.

One confirmed missable: Donnie's H&L .38 pistol. Miss the trunk before the car burns and it is gone permanently.

The earliest unique sniper is the Kingfishers Laird 350, found in a weapon case at the Manatee Motel in Chapter 1. The earliest free pistol is the Assassin Nipper .38, suppressed, sitting in a deck hatch on a wrecked spy boat in the Permit Keys.

- [GTA 6 Unique Weapon Locations: Every Variant](/guides/gta-6-unique-weapon-locations)
- [GTA 6 Weapons List: Every Confirmed Gun and Carry System](/guides/gta-6-weapons-list-confirmed)
- [GTA 6 Free Early Unique Weapons: Permit Keys & Hamlet](/guides/gta-6-free-early-unique-weapons)
- [GTA 6 Unique Pistol Locations: Every Variant](/guides/gta-6-unique-pistol-locations)
- [GTA 6 Unique Sniper Rifle Locations](/guides/gta-6-unique-sniper-rifle-locations)
- [GTA 6 Unique SMG Locations (Every Variant)](/guides/gta-6-unique-smg-locations)
- [GTA 6 Unique Assault Rifle Locations](/guides/gta-6-unique-assault-rifle-locations)
- [GTA 6 Unique Shotgun Locations (Every Variant)](/guides/gta-6-unique-shotgun-locations)
- [GTA 6 Underwater & Hidden Weapon Locations](/guides/gta-6-underwater-hidden-weapon-locations)

---

## Collectibles and Hidden Items

The 100% checklist requires completing specific thresholds across every collectible category. You never need every single item in every category, but you need to know the exact cutoffs before you start.

| Collectible | Total | Required for 100% | Trophy threshold |
|---|---|---|---|
| WAiNK scans | 108 | 100 | 100 (You WAiNKer! Silver) |
| Stunt spots | 397 | 300 | 250 (Cunning Stunts Silver) |
| Collectible card sets | 18 sets / 480 cards | 15 sets + 3 cards per county | 3 sets (Don't Touch My Deck Silver) |
| Treasure dive sets | 7 | 5 | All 33 Underwater Discoveries required |

WAiNK scans are split across five sets. 8 locations can be skipped entirely. Nothing in the WAiNK list is missable.

Stunt spots break down as 130 Stunt Jumps, 202 Under the Bridges, 40 Knife Flights, and 25 BASE Jumps. Track incomplete ones as purple icons under Map > Exploration > Stunt Spots.

Collectible cards track under Progress > Collections > Collectible Cards. Two cards in the Port Gellhorn and Ambrosia set are gone the moment Chapter 2 closes. Get those before Checking Out.

Kenton Rees runs Island Dreams Boat Charters in Key Lento. The dive work does not open until the main mission Island Dreams wraps. Purple search circles do not appear on the map until after Kenton calls you post-mission.

- [GTA 6 Collectible Cards: All 18 Sets, Locations & Rewards](/guides/gta-6-collectible-cards-locations)
- [GTA 6 WAiNK Scan Locations: All 108 Spots for 100%](/guides/gta-6-waink-scan-locations)
- [GTA 6 Stunt Jumps: All 397 Stunts, Bridges & BASE Jumps](/guides/gta-6-stunts-guide)
- [GTA 6 Treasure Locations: All Kenton Wrecks & Dive Sites](/guides/gta-6-treasure-locations)
- [GTA 6 Collectible Cards: Port Gellhorn & Ambrosia](/guides/gta-6-collectible-cards-port-gellhorn-ambrosia)
- [GTA 6 Collectible Cards: Belville & Mount Kalaga](/guides/gta-6-collectible-cards-belville-mount-kalaga)
- [GTA 6 Collectible Cards: Leonida Keys & Grassrivers](/guides/gta-6-collectible-cards-leonida-keys-grassrivers)
- [GTA 6 Collectible Card Locations: Vice City](/guides/gta-6-collectible-cards-vice-city)
- [GTA 6 UFO Questline: Start Location, Puzzles & Rewards](/guides/gta-6-ufo-mission)
- [GTA 6 Peewees Billboards: Mr Enigma Puzzle Answer](/guides/gta-6-peewees-billboards-mr-enigma)

---

## Trophies and 100% Completion

GTA 6 has 55 trophies on PS5. The Platinum is called Vice Got a Price! and requires every other trophy. Estimated time to Platinum is about 200 hours. The 100% completion checklist only appears after you finish the story. Everything you do before the credits counts toward it.

Trophy breakdown: 1 Platinum, 2 Gold, 6 Silver, 46 Bronze. Xbox has 55 achievements and 1,000 total Gamerscore.

The only potentially missable trophy step is the balcony meditation at Jason's house in Chapter 1. Everything else is available in free roam after the story ends.

- [GTA 6 Trophy Guide: All 55 Trophies & 100% Roadmap](/guides/gta-6-trophy-guide-100-percent)

---

## Vice City, Leonida and the Map

Leonida is the fictional U.S. state where GTA 6 is set. Rockstar confirmed this in Trailer 1, released December 5, 2023. It maps loosely to Florida. The name is a Rockstar invention.

Leonida is roughly twice the size of GTA 5's map. That figure comes from Aaron Garbut, co-studio head at Rockstar North. The map is not just Vice City with countryside attached. It is a full state with distinct regions, each with its own geography, tone, economy, and criminal ecosystem.

Over 170 animal species populate Leonida: 60+ birds, 30+ land mammals, sorted into Rare, Discoverable, and Legendary tiers.

Rockstar confirmed two ways to get the official Leonida map: a free printable download at rockstargames.com/VI on November 19, and a $0.99 double-sided physical poster from the Rockstar Store shortly after launch.

Rockstar developers spent years on research trips across Florida before building Leonida, riding with police officers in some towns and with gang members in others, flying helicopters low over the Everglades.

Use the [DecodedSix interactive map](/map) to track locations, collectibles, and points of interest across Leonida.

- [GTA 6 Vice City: Map, Setting & What's Confirmed](/guides/gta-6-vice-city-location-details-3)
- [GTA 6 Leonida Locations: Every Region & What's There](/guides/gta-6-leonida-locations-guide)
- [GTA 6 Map: Free Leonida Map Download and the $0.99 Poster](/news/gta-6-leonida-map-free-download-rockstar-store-poster)
- [GTA 6 Weather System Explained: Hurricanes, Localized Storms, and How It Actually Works](/news/gta-6-weather-system-hurricanes-explained)
- [GTA 6 NPC System: Why Rockstar Calls Leonida the Most Alive World It's Ever Built](/news/gta-6-npc-system-most-alive-world-rockstar-has-built)
- [GTA 6 Rockstar Confirmed Features: Every New Detail for Leonida](/news/gta-6-game-informer-features-every-new-detail)
- [Rockstar Rode With Cops and Gang Members Across Florida to Build GTA 6](/news/gta-6-rockstar-florida-research-cops-gang-members)
- [GTA 6 Open World Activities: Every Confirmed Side Activity So Far](/news/gta-6-open-world-activities-every-confirmed-so-far)
- [Interactive Map](/map)

---

## Editions and Where to Buy

GTA 6 ships in two editions. The story is identical across both. The $20 gap buys extras, not narrative access.

| Edition | Price | What's extra |
|---|---|---|
| Standard | $79.99 | Base game |
| Ultimate | $99.99 | Additional vehicles, items across 5 chapters |

No US retailer discounted Standard Edition at Black Friday or Cyber Monday 2026. Amazon listed Standard at $79.99 for PS5 and $79.97 for Xbox at Cyber Monday. Walmart had a code-in-box copy at $79.97.

The Vintage Vice City Pack was Rockstar's launch incentive for early buyers. The free window has closed. It is now a $4.99 standalone add-on on PS5 and Xbox Series X|S. It includes a classic car, retro outfits, and a weapon pattern based on the original 2002 GTA Vice City aesthetic.

The $399.99 Collector's Box is available from the Rockstar Store. The game is not included.

- [Where to Buy GTA 6: Best Prices & Editions](/news/gta-6-pre-order-guide-editions-bonuses-worth-it)
- [GTA 6 Ultimate Edition vs Standard: Is $20 Worth It?](/guides/gta-6-ultimate-edition-vs-standard-edition)
- [GTA 6 Vintage Vice City Pack: Every Item & How to Get It](/guides/gta-6-vintage-vice-city-pack-guide)
- [GTA 6 Merch: Every Vice City Item on the Rockstar Store](/news/gta-6-vice-city-merch-rockstar-store-prices-stock)

---

## Combat, Driving and Wanted Level Tips

GTA 6's wanted system is more layered than GTA 5's in every confirmed dimension. Police identify you by your clothing, not just your face. Bystanders can call in crimes before a single cop arrives. The Heat system sits on top of the returning six-star wanted level.

The practical implication: change your clothes after a job. A clothing change breaks visual identification. A vehicle change helps but is secondary to appearance.

The hidden Vehicle menu is one of the most useful controls most players never find. Hold D-pad Left in any car. Flick the right stick upward to reach the Vehicle section. Roof, windows, hazards, engine, and trunk controls are all there. At least 20 confirmed controls are buried in the default layout.

NPCs in Leonida are aware of being watched. Stand too close to a conversation and listen too long and you get called out. Civilians can initiate violence themselves. This is not a world where only the player carries a weapon.

Jason and Lucia's relationship has mechanical weight. They text each other organically in-game. Ignore messages too often and the relationship degrades. That has in-game consequences, not just narrative ones.

Rockstar confirmed GTA 6 uses PS5-specific DualSense features: haptic feedback and adaptive triggers are built into the game on PS5. A third-party pad that skips haptics is missing features the game was built around.

- [GTA 6 Wanted Level: How the System Works](/guides/gta-6-wanted-level-tips)
- [GTA 6 Hidden Car Controls & Driving Tips (PS5 & Xbox)](/guides/gta-6-hidden-car-controls-driving-tips)
- [GTA 6 Relationship System Deep Dive: How Jason and Lucia Actually Work as a Couple](/news/gta-6-relationship-system-jason-lucia-deep-dive)
- [GTA 6 Character Customization: How Jason and Lucia's Appearance Actually Changes](/news/gta-6-character-customization-appearance-explained)
- [GTA 6 Controllers: DualSense Edge vs Standard vs Third-Party](/guides/best-controller-for-gta-6-ps5)
- [GTA 6 Headsets: Why Tempest 3D Audio Changes What You Need](/guides/best-headset-for-gta-6-ps5-tempest-3d-audio)
- [GTA 6 on OLED: Why the LG C5 Is the TV Rockstar's Graphics Actually Deserve](/news/gta-6-oled-tv-lg-c5-best-tv-ps5)
- [GTA 6 on PS5: Monitors That Hit 4K/120Hz](/guides/best-gaming-monitor-gta-6-ps5)
- [GTA 6 Soundtrack: Justice Score Release Date, Vinyl & Tracks](/news/gta-6-justice-original-score-release-date-vinyl-tracks)
`.trim()

export default function CompleteGuidePage() {
  return (
    <>
      <Header />

      <div
        className="relative overflow-hidden border-b border-white/[0.06]"
        style={{ background: 'linear-gradient(to bottom, #110a14, #0a0a0a)', minHeight: '20vh' }}
      >
        <div className="container py-12">
          <p className="font-ibm text-[11px] font-bold uppercase tracking-[0.12em] mb-3" style={{ color: '#2fc4e8' }}>
            The Hub
          </p>
          <h1
            className="font-heading font-black text-bright leading-tight mb-3"
            style={{ fontSize: 'clamp(28px, 4.5vw, 52px)' }}
          >
            GTA 6 Complete Guide
          </h1>
          <p className="text-quiet text-[15px] max-w-2xl">
            Every major system in GTA 6 in one place, each linked to the guide that goes deeper.
          </p>
        </div>
      </div>

      <article className="container py-10 max-w-3xl">
        <ArticleMarkdown content={BODY} />

        <section className="mt-10 border-t border-white/[0.06] pt-8">
          <h2 className="font-heading font-bold text-2xl text-bright mb-6">Frequently Asked Questions</h2>
          <div className="space-y-5">
            {FAQ.map((pair, i) => (
              <div key={i} className="border border-white/[0.06] rounded-xl p-5" style={{ background: '#0d0d0d' }}>
                <h3 className="font-heading font-bold text-base text-bright mb-2">{pair.question}</h3>
                <p className="text-quiet text-sm leading-relaxed">{pair.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </article>

      <div className="container max-w-3xl mb-14">
        <NewsletterSignup variant="section" />
      </div>

      <Footer />
    </>
  )
}
