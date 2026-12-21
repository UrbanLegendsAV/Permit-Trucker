# Permit data verification

Written 2026-12-21 from the code on this branch. Nothing in this file is a statement about what any town really requires. It is a list of what the app's data says and whether the repo records where each value came from.

## Read this first

- **I could not check any value against an official source.** Town, health district and state websites are not reachable from the environment this work was done in. Every "source recorded?" answer below is about what is written in the repo, not about whether the value is right.
- **No town in the seed data has a recorded official source** (a .gov or official-document link plus the date it was checked). The database had no place to store one until this branch added three fields to each town: official source link, date checked, and a note.
- **Result: all 169 towns are shown in the app as "Not yet verified — confirm with the town."** Fee amounts from the seed are shown as "unconfirmed" and are never presented as fact. A town switches to "Checked" only after an admin records a source link and a checked date for it (Account → Town sources, staff only). When that is done the app shows the link and the "last checked" date on every permit for that town.
- Recording a source marks the whole town as checked. Before you record one, confirm every row for that town in this file (fees for each permit type, required documents, contact, form link), and correct the values in Admin if they are wrong.
- **No permit data was changed on this branch.** Wrong-looking values were flagged here, not corrected.

## Summary

| Data set | Where it lives | Rows | Official source recorded in repo | Status |
|---|---|---|---|---|
| Detailed town records (fees, required documents, portal link, notes) | `server/seed.ts`, `ctTowns` | 21 towns | None | **NEEDS OWNER VERIFICATION** |
| Placeholder town records (same fee and requirements for every town) | `server/seed-ct-towns.ts`, `seedAllCTTowns` | 148 towns | None | **NEEDS OWNER VERIFICATION**: values are placeholders, not data |
| Town → health district list, district websites | `server/seed-ct-towns.ts` | 64 districts, 169 towns | None. Matches a pasted text file in `attached_assets/` that names no source and no date | **NEEDS OWNER VERIFICATION** |
| Renewal dates and deadlines | not in the seed data at all | 0 | n/a | The app has **no** renewal or deadline rules. Expiry dates are typed in by the user from their own permit |
| Contact details (department, phone, email, address) | not in the seed data | 0 | n/a | The app stores none per town. Only a website link (see below) |
| Fillable form templates | `server/lib/pdf-service.ts` + PDFs in `attached_assets/` | 3 templates | Files are in the repo; no download link or date recorded | **NEEDS OWNER VERIFICATION**; feature is switched off |
| "Confidence score" per town | both seed files | 169 | None. No method recorded for how the numbers were chosen | Removed from the user interface |
| Wording about requirements in the interface | `client/src` | see last section | None | Reworded or removed, listed below |

## 1. Detailed town records (`server/seed.ts`)

One table per town. "Value in app" is copied by script from the seed file. The seed has no deadline, renewal or contact fields, so those rows say so.

### Bethel (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $175 | Partial: a Bethel Health Department licence application PDF in `attached_assets/` (file saved 2025-12-22, form marked "2025 Rev. 7-10") lists licence fees by class: Class 1 $175, Class 2 $350, Class 3 $350, Class 4 $375. The app stores only $175. No download link or check date recorded | **NEEDS OWNER VERIFICATION**: single value does not cover Classes 2–4 |
| Fee: temporary permit | $75 | None. Not found in the Bethel PDFs in `attached_assets/` | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $100 | None. Not found in the Bethel PDFs in `attached_assets/` | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, menu. Marked not required: background check, vehicle inspection, commissary letter | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://bethel-ct.gov/?SEC=B6C10D79-A9D5-41BA-AB9A-934BA60CAB2D` (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "CFPM certificate required for Class 2, 3, and 4" | Partial: similar wording appears on the Bethel Health Department application PDF in `attached_assets/` (no download link or check date recorded) | **NEEDS OWNER VERIFICATION** |
| Note 2 | "24-hour emergency contact required" | Partial: similar wording appears on the Bethel Health Department application PDF in `attached_assets/` (no download link or check date recorded) | **NEEDS OWNER VERIFICATION** |
| Note 3 | "Submit to Bethel Health Department" | None | **NEEDS OWNER VERIFICATION** |
| Note 4 | "License not issued if taxes delinquent 1+ years" | Partial: similar wording appears on the Bethel Health Department application PDF in `attached_assets/` (no download link or check date recorded) | **NEEDS OWNER VERIFICATION** |

### Danbury (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $150 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $50 | None | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $100 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://danburyct-health.viewpointcloud.com` (form type: online_portal) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Must apply 30 days in advance" | None | **NEEDS OWNER VERIFICATION** |

### Stamford (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $200 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $75 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, background check, health inspection, fire inspection, vehicle inspection, commissary letter, menu. Marked not required: none | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://www.stamfordct.gov/health` (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Background check required for all operators" | None | **NEEDS OWNER VERIFICATION** |

### Norwalk (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $175 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $60 | None | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $125 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: mail_in) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Mail applications to Health Department" | None | **NEEDS OWNER VERIFICATION** |

### Bridgeport (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $180 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $65 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, background check, health inspection, fire inspection, vehicle inspection, commissary letter, menu. Marked not required: none | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://www.bridgeportct.gov` (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Police clearance required" | None | **NEEDS OWNER VERIFICATION** |

### New Haven (New Haven County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $250 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $100 | None | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $175 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, background check, health inspection, fire inspection, vehicle inspection, commissary letter, menu. Marked not required: none | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://www.newhavenct.gov/health` (form type: online_portal) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Yale event permits require additional approval" | None | **NEEDS OWNER VERIFICATION** |

### Hartford (Hartford County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $200 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $80 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, background check, health inspection, fire inspection, commissary letter, menu. Marked not required: vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://www.hartfordct.gov` (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Downtown permits limited availability" | None | **NEEDS OWNER VERIFICATION** |

### West Hartford (Hartford County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $175 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $50 | None | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $125 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### New London (New London County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $125 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $40 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, commissary letter, menu. Marked not required: background check, fire inspection, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: mail_in) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Torrington (Litchfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $100 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $35 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter. Marked not required: background check, vehicle inspection, menu | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Middletown (Middlesex County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $150 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $50 | None | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $100 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Wesleyan campus events require university approval" | None | **NEEDS OWNER VERIFICATION** |

### Greenwich (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $300 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $125 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, background check, health inspection, fire inspection, vehicle inspection, commissary letter, menu. Marked not required: none | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://www.greenwichct.gov` (form type: online_portal) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Higher insurance requirements" | None | **NEEDS OWNER VERIFICATION** |
| Note 2 | "Location approval required" | None | **NEEDS OWNER VERIFICATION** |

### Milford (New Haven County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $140 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $45 | None | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $95 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Beach permits seasonal only" | None | **NEEDS OWNER VERIFICATION** |

### Hamden (New Haven County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $135 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $50 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Manchester (Hartford County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $150 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $55 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Bristol (Hartford County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $120 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $40 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, commissary letter, menu. Marked not required: background check, fire inspection, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: mail_in) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Westport (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $275 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $100 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, background check, health inspection, fire inspection, vehicle inspection, commissary letter, menu. Marked not required: none | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | `https://www.westportct.gov` (form type: online_portal) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |
| Note 1 | "Limited locations approved for food trucks" | None | **NEEDS OWNER VERIFICATION** |

### Fairfield (Fairfield County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $175 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $60 | None | **NEEDS OWNER VERIFICATION** |
| Fee: seasonal permit | $120 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary, seasonal | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Wallingford (New Haven County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $130 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $45 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter. Marked not required: background check, vehicle inspection, menu | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Enfield (Hartford County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $110 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $35 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, commissary letter, menu. Marked not required: background check, fire inspection, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: mail_in) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

### Meriden (New Haven County)

| Field | Value in app | Source recorded in repo | Status |
|---|---|---|---|
| Fee: yearly permit | $125 | None | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $40 | None | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION**: owner to supply if the app should show it |
| Required documents | Required: insurance certificate, health inspection, fire inspection, commissary letter, menu. Marked not required: background check, vehicle inspection | None | **NEEDS OWNER VERIFICATION** |
| Contact (department, phone, email) | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | none in this file (the health-district website from section 3 is used instead) (form type: pdf_download) | None: link not checked, could not be opened from here | **NEEDS OWNER VERIFICATION** |

## 2. Placeholder town records (`server/seed-ct-towns.ts`)

The 148 towns not listed in section 1 are created with **identical placeholder values**. These are not researched data:

| Field | Value given to every one of these towns | Source recorded | Status |
|---|---|---|---|
| Fee: yearly permit | $100 | None (placeholder) | **NEEDS OWNER VERIFICATION** |
| Fee: temporary permit | $50 | None (placeholder) | **NEEDS OWNER VERIFICATION** |
| Permit types offered | yearly, temporary | None | **NEEDS OWNER VERIFICATION** |
| Deadline / renewal | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Required documents | Required: insurance certificate, health inspection, commissary letter, menu. Marked not required: background check, fire inspection, vehicle inspection | None (placeholder) | **NEEDS OWNER VERIFICATION** |
| Contact | not stored | n/a | **NEEDS OWNER VERIFICATION** |
| Form / portal link | the health district's website address from section 3 | None | **NEEDS OWNER VERIFICATION** |
| Note | "Verify requirements with health district" | n/a | n/a |

Because these amounts are placeholders, the app shows **no fee and no town-specific document list** for these towns until an admin records an official source. It shows a general list of documents headed "Documents towns commonly ask for" and tells the user to ask the town.

Towns with placeholder values: Andover, Ansonia, Ashford, Avon, Barkhamsted, Beacon Falls, Berlin, Bethany, Bethlehem, Bloomfield, Bolton, Bozrah, Branford, Bridgewater, Brookfield, Brooklyn, Burlington, Canaan, Canterbury, Canton, Chaplin, Cheshire, Chester, Clinton, Colchester, Colebrook, Columbia, Cornwall, Coventry, Cromwell, Darien, Deep River, Derby, Durham, East Granby, East Haddam, East Hampton, East Hartford, East Haven, East Lyme, East Windsor, Eastford, Easton, Ellington, Essex, Farmington, Franklin, Glastonbury, Goshen, Granby, Griswold, Groton, Guilford, Haddam, Hampton, Hartland, Harwinton, Hebron, Kent, Killingly, Killingworth, Lebanon, Ledyard, Lisbon, Litchfield, Lyme, Madison, Mansfield, Marlborough, Middlebury, Middlefield, Monroe, Montville, Morris, Naugatuck, New Britain, New Canaan, New Fairfield, New Hartford, New Milford, Newington, Newtown, Norfolk, North Branford, North Canaan, North Haven, North Stonington, Norwich, Old Lyme, Old Saybrook, Orange, Oxford, Plainfield, Plainville, Plymouth, Pomfret, Portland, Preston, Prospect, Putnam, Redding, Ridgefield, Rocky Hill, Roxbury, Salem, Salisbury, Scotland, Seymour, Sharon, Shelton, Sherman, Simsbury, Somers, South Windsor, Southbury, Southington, Sprague, Stafford, Sterling, Stonington, Stratford, Suffield, Thomaston, Thompson, Tolland, Trumbull, Union, Vernon, Voluntown, Warren, Washington, Waterbury, Waterford, Watertown, West Haven, Westbrook, Weston, Wethersfield, Willington, Wilton, Winchester, Windham, Windsor, Windsor Locks, Wolcott, Woodbridge, Woodbury, Woodstock.

## 3. Town → health authority, and authority websites (`server/seed-ct-towns.ts`)

The list matches `attached_assets/Pasted-Town-City-Health-Authority-Website-Link-Andover-Eastern_1766773033000.txt` (saved 2025-12-26). That file names no official source and no date, so every row is **NEEDS OWNER VERIFICATION**. Health districts change membership; check each row against the state's current list of local health departments.

| Town | Health authority in app | Website in app | Source recorded | Status |
|---|---|---|---|---|
| Andover | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Ansonia | Naugatuck Valley Health District | nvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Ashford | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Avon | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Barkhamsted | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Beacon Falls | Naugatuck Valley Health District | nvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Berlin | Central Connecticut Health District | ccthd.org | None | **NEEDS OWNER VERIFICATION** |
| Bethany | Quinnipiack Valley Health District | qvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Bethel | Bethel Health Dept. | bethel-ct.gov | None | **NEEDS OWNER VERIFICATION** |
| Bethlehem | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Bloomfield | West Hartford-Bloomfield District | westhartfordct.gov | None | **NEEDS OWNER VERIFICATION** |
| Bolton | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Bozrah | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Branford | East Shore District Health | esdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Bridgeport | Bridgeport Health & Social Services | bridgeportct.gov | None | **NEEDS OWNER VERIFICATION** |
| Bridgewater | Newtown Health District | newtown-ct.gov/health-district | None | **NEEDS OWNER VERIFICATION** |
| Bristol | Bristol-Burlington Health District | bbhd.org | None | **NEEDS OWNER VERIFICATION** |
| Brookfield | Brookfield Health Dept. | brookfieldct.gov | None | **NEEDS OWNER VERIFICATION** |
| Brooklyn | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Burlington | Bristol-Burlington Health District | bbhd.org | None | **NEEDS OWNER VERIFICATION** |
| Canaan | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Canterbury | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Canton | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Chaplin | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Cheshire | Chesprocott Health District | chesprocott.org | None | **NEEDS OWNER VERIFICATION** |
| Chester | CT River Area Health District | crahd.org | None | **NEEDS OWNER VERIFICATION** |
| Clinton | CT River Area Health District | crahd.org | None | **NEEDS OWNER VERIFICATION** |
| Colchester | Chatham Health District | chathamhealth.org | None | **NEEDS OWNER VERIFICATION** |
| Colebrook | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Columbia | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Cornwall | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Coventry | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Cromwell | Cromwell Health Dept. | cromwellct.com | None | **NEEDS OWNER VERIFICATION** |
| Danbury | Danbury Health & Human Services | danbury-ct.gov | None | **NEEDS OWNER VERIFICATION** |
| Darien | Darien Health Dept. | darienct.gov | None | **NEEDS OWNER VERIFICATION** |
| Deep River | CT River Area Health District | crahd.org | None | **NEEDS OWNER VERIFICATION** |
| Derby | Naugatuck Valley Health District | nvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Durham | Durham Health Dept. | townofdurhamct.org | None | **NEEDS OWNER VERIFICATION** |
| East Granby | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| East Haddam | Chatham Health District | chathamhealth.org | None | **NEEDS OWNER VERIFICATION** |
| East Hampton | Chatham Health District | chathamhealth.org | None | **NEEDS OWNER VERIFICATION** |
| East Hartford | East Hartford Health Dept. | easthartfordct.gov | None | **NEEDS OWNER VERIFICATION** |
| East Haven | East Shore District Health | esdhd.org | None | **NEEDS OWNER VERIFICATION** |
| East Lyme | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| East Windsor | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Eastford | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Easton | Aspetuck Health District | aspetuckhd.org | None | **NEEDS OWNER VERIFICATION** |
| Ellington | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Enfield | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Essex | Essex Health Dept. | essexct.gov | None | **NEEDS OWNER VERIFICATION** |
| Fairfield | Fairfield Health Dept. | fairfieldct.org | None | **NEEDS OWNER VERIFICATION** |
| Farmington | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Franklin | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Glastonbury | Glastonbury Health Dept. | glastonbury-ct.gov | None | **NEEDS OWNER VERIFICATION** |
| Goshen | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Granby | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Greenwich | Greenwich Health Dept. | greenwichct.gov | None | **NEEDS OWNER VERIFICATION** |
| Griswold | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Groton | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| Guilford | Guilford Health Dept. | ci.guilford.ct.us | None | **NEEDS OWNER VERIFICATION** |
| Haddam | CT River Area Health District | crahd.org | None | **NEEDS OWNER VERIFICATION** |
| Hamden | Quinnipiack Valley Health District | qvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Hampton | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Hartford | Hartford Health & Human Services | hartfordct.gov | None | **NEEDS OWNER VERIFICATION** |
| Hartland | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Harwinton | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Hebron | Chatham Health District | chathamhealth.org | None | **NEEDS OWNER VERIFICATION** |
| Kent | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Killingly | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Killingworth | Killingworth Health Dept. | townofkillingworth.com | None | **NEEDS OWNER VERIFICATION** |
| Lebanon | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Ledyard | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| Lisbon | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Litchfield | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Lyme | Lyme Health Dept. | townlyme.org | None | **NEEDS OWNER VERIFICATION** |
| Madison | Madison Health Dept. | madisonct.org | None | **NEEDS OWNER VERIFICATION** |
| Manchester | Manchester Health Dept. | manchesterct.gov | None | **NEEDS OWNER VERIFICATION** |
| Mansfield | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Marlborough | Chatham Health District | chathamhealth.org | None | **NEEDS OWNER VERIFICATION** |
| Meriden | Meriden Health & Human Services | meridenct.gov | None | **NEEDS OWNER VERIFICATION** |
| Middlebury | Middlebury Health Dept. | middlebury-ct.org | None | **NEEDS OWNER VERIFICATION** |
| Middlefield | Middlefield Health Dept. | middlefieldct.org | None | **NEEDS OWNER VERIFICATION** |
| Middletown | Middletown Health Dept. | middletownct.gov | None | **NEEDS OWNER VERIFICATION** |
| Milford | Milford Health Dept. | ci.milford.ct.us | None | **NEEDS OWNER VERIFICATION** |
| Monroe | Monroe Health Dept. | monroect.org | None | **NEEDS OWNER VERIFICATION** |
| Montville | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Morris | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Naugatuck | Naugatuck Valley Health District | nvhd.org | None | **NEEDS OWNER VERIFICATION** |
| New Britain | New Britain Health Dept. | newbritainct.gov | None | **NEEDS OWNER VERIFICATION** |
| New Canaan | New Canaan Health Dept. | newcanaan.info | None | **NEEDS OWNER VERIFICATION** |
| New Fairfield | New Fairfield Health Dept. | newfairfield.org | None | **NEEDS OWNER VERIFICATION** |
| New Hartford | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| New Haven | New Haven Health Dept. | newhavenct.gov | None | **NEEDS OWNER VERIFICATION** |
| New London | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| New Milford | Housatonic Valley Health District | hvhd.us | None | **NEEDS OWNER VERIFICATION** |
| Newington | Central Connecticut Health District | ccthd.org | None | **NEEDS OWNER VERIFICATION** |
| Newtown | Newtown Health District | newtown-ct.gov/health-district | None | **NEEDS OWNER VERIFICATION** |
| Norfolk | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| North Branford | East Shore District Health | esdhd.org | None | **NEEDS OWNER VERIFICATION** |
| North Canaan | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| North Haven | Quinnipiack Valley Health District | qvhd.org | None | **NEEDS OWNER VERIFICATION** |
| North Stonington | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| Norwalk | Norwalk Health Dept. | norwalkct.org | None | **NEEDS OWNER VERIFICATION** |
| Norwich | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Old Lyme | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| Old Saybrook | CT River Area Health District | crahd.org | None | **NEEDS OWNER VERIFICATION** |
| Orange | Orange Health Dept. | orange-ct.gov | None | **NEEDS OWNER VERIFICATION** |
| Oxford | Housatonic Valley Health District | hvhd.us | None | **NEEDS OWNER VERIFICATION** |
| Plainfield | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Plainville | Plainville-Southington District | pshd.org | None | **NEEDS OWNER VERIFICATION** |
| Plymouth | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Pomfret | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Portland | Chatham Health District | chathamhealth.org | None | **NEEDS OWNER VERIFICATION** |
| Preston | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Prospect | Chesprocott Health District | chesprocott.org | None | **NEEDS OWNER VERIFICATION** |
| Putnam | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Redding | Redding Health Dept. | townofreddingct.org | None | **NEEDS OWNER VERIFICATION** |
| Ridgefield | Ridgefield Health Dept. | ridgefieldct.org | None | **NEEDS OWNER VERIFICATION** |
| Rocky Hill | Central Connecticut Health District | ccthd.org | None | **NEEDS OWNER VERIFICATION** |
| Roxbury | Newtown Health District | newtown-ct.gov/health-district | None | **NEEDS OWNER VERIFICATION** |
| Salem | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Salisbury | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Scotland | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Seymour | Naugatuck Valley Health District | nvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Sharon | Housatonic Valley Health District | hvhd.us | None | **NEEDS OWNER VERIFICATION** |
| Shelton | Naugatuck Valley Health District | nvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Sherman | Sherman Health Dept. | townofshermanct.org | None | **NEEDS OWNER VERIFICATION** |
| Simsbury | Farmington Valley Health District | fvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Somers | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| South Windsor | South Windsor Health Dept. | southwindsor-ct.gov | None | **NEEDS OWNER VERIFICATION** |
| Southbury | Housatonic Valley Health District | hvhd.us | None | **NEEDS OWNER VERIFICATION** |
| Southington | Plainville-Southington District | pshd.org | None | **NEEDS OWNER VERIFICATION** |
| Sprague | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Stafford | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Stamford | Stamford Dept. of Health | stamfordct.gov | None | **NEEDS OWNER VERIFICATION** |
| Sterling | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Stonington | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| Stratford | Stratford Health Dept. | stratfordct.gov | None | **NEEDS OWNER VERIFICATION** |
| Suffield | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Thomaston | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Thompson | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Tolland | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Torrington | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Trumbull | Trumbull Health Dept. | trumbull-ct.gov | None | **NEEDS OWNER VERIFICATION** |
| Union | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |
| Vernon | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Voluntown | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Wallingford | Wallingford Health Dept. | wallingfordct.gov | None | **NEEDS OWNER VERIFICATION** |
| Warren | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Washington | Housatonic Valley Health District | hvhd.us | None | **NEEDS OWNER VERIFICATION** |
| Waterbury | Waterbury Health Dept. | waterburyct.org | None | **NEEDS OWNER VERIFICATION** |
| Waterford | Ledge Light Health District | llhd.org | None | **NEEDS OWNER VERIFICATION** |
| Watertown | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| West Hartford | West Hartford-Bloomfield District | westhartfordct.gov | None | **NEEDS OWNER VERIFICATION** |
| West Haven | West Haven Health Dept. | cityofwesthaven.com | None | **NEEDS OWNER VERIFICATION** |
| Westbrook | Westbrook Health Dept. | westbrookct.us | None | **NEEDS OWNER VERIFICATION** |
| Weston | Weston Health Dept. | westonct.gov | None | **NEEDS OWNER VERIFICATION** |
| Westport | Aspetuck Health District | aspetuckhd.org | None | **NEEDS OWNER VERIFICATION** |
| Wethersfield | Central Connecticut Health District | ccthd.org | None | **NEEDS OWNER VERIFICATION** |
| Willington | Eastern Highlands Health District | ehhd.org | None | **NEEDS OWNER VERIFICATION** |
| Wilton | Wilton Health Dept. | wiltonct.org | None | **NEEDS OWNER VERIFICATION** |
| Winchester | Torrington Area Health District | tahd.org | None | **NEEDS OWNER VERIFICATION** |
| Windham | Uncas Health District | uncashd.org | None | **NEEDS OWNER VERIFICATION** |
| Windsor | Windsor Health Dept. | townofwindsorct.com | None | **NEEDS OWNER VERIFICATION** |
| Windsor Locks | North Central Health District | ncdhd.org | None | **NEEDS OWNER VERIFICATION** |
| Wolcott | Chesprocott Health District | chesprocott.org | None | **NEEDS OWNER VERIFICATION** |
| Woodbridge | Quinnipiack Valley Health District | qvhd.org | None | **NEEDS OWNER VERIFICATION** |
| Woodbury | Housatonic Valley Health District | hvhd.us | None | **NEEDS OWNER VERIFICATION** |
| Woodstock | Northeast District Health | nddh.org | None | **NEEDS OWNER VERIFICATION** |

## 4. Form templates (`server/lib/pdf-service.ts`)

Three fillable-form templates point at PDFs saved in `attached_assets/`. The repo does not record where or when each file was downloaded, and forms are revised (one is marked "2025 Rev. 7-10", one "7-15-25"). The form-filling feature is switched off for launch (`FEATURE_AUTOFILL`).

| Template id | Labelled as | File | Finding | Status |
|---|---|---|---|---|
| `newtown_mfe` | Newtown | `Fillable_FOOD_SERVICE_PLAN_Review_Application_Packet_7-15-25_…pdf` | The text of this PDF is headed "Bethel Health Department", not Newtown | **NEEDS OWNER VERIFICATION**: label and file may not match |
| `bethel_seasonal` | Bethel | `Fillable_TemporarySeasonal_Food_Service_License_Application_Fi_…pdf` | No source link or date | **NEEDS OWNER VERIFICATION** |
| `newtown_new_license` | Newtown | `Food_License_New-Chg_Owner-Renewal_Application_2025_Rev.7-10-2_…pdf` | The text of this PDF is headed "Bethel Health Department", not Newtown | **NEEDS OWNER VERIFICATION**: label and file may not match |

Also in `attached_assets/`: a City of Danbury "License Application for Itinerant Food Vendor" PDF (saved 2025-12-23). It contains no fee amounts that I could find, so it does not support the Danbury fees in section 1.

## 5. Wording in the app that stated requirements as fact

| Where (before this branch) | Text | Source | What was done |
|---|---|---|---|
| `client/src/components/requirements-checklist.tsx` | "Typically $1M per occurrence" (insurance) | None | Removed. The checklist now names the document only |
| same file | "Estimated Fees" with seed amounts | None | Labelled "unconfirmed" beside the not-verified note; hidden for placeholder towns |
| `client/src/components/confidence-indicator.tsx` | "verified by multiple users" and a percentage | None; no such verification exists | Component no longer used |
| `client/index.html` | "File food truck permits for every Connecticut town automatically" | Not true of the product | Replaced with a plain description |
| `server/seed.ts`, `defaultConfigs` | Subscription price 29.99 | Owner decision, not permit data | Billing is switched off; price not shown. Owner to decide pricing |

## How the app shows this

- Every town has a status: **Checked** (source link + date recorded by an admin) or **Not yet verified**.
- Not yet verified: a visible amber note, "Not yet verified — confirm with the town", appears on the town step when adding a permit, on the permit page, and on the town group in the permit list. For the 21 towns in section 1 the stored document list and fee are shown, each labelled as unconfirmed. For the placeholder towns in section 2 no fee is shown and the checklist is the general one, headed "Documents towns commonly ask for".
- Checked: the note is replaced by "Checked against the official source on <date>" with a link to the source.
- Every signed-in screen carries the line "This is guidance, not legal advice. Always confirm with your town."

## What the owner needs to do, per town

1. Open the town's or health district's official page (or call them).
2. Confirm or correct: fee for each permit type, renewal date or period, required documents, contact details, and the form or portal link.
3. Correct any wrong values in Staff tools, then in Account → Town sources paste the official link, set the date checked, and add a short note (for example which fee schedule you read).
4. Start with the towns your users actually pick. A town that nobody has checked stays labelled "Not yet verified", which is safe to launch with.
