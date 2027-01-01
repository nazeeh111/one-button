# What a missing ellipsis taught us

[Study design](CATALOG-PLAN.md) · [Original scores](catalog-results.json) · [Change after inspection](CATALOG-REPAIR.md) · [Revised scores](catalog-guarded.json) · [Implementation](../../protocol/quick.js)

A command intended by the simulated user disappeared. **Delete Tag** was still present. Its words matched the missing **Delete Tag…**. In the original test this yielded an attractive shortcut to a different entry. The host would still require approval. Presenting it as the likely command was itself a problem. A user can reasonably care about a distinction that the word model discarded.

These are static, source-derived command catalogs. The labels do not establish which operations actually show a dialog, operate immediately, appear together, or are possible in any given application state. No real command ran.

## Three inputs and one question

If a person has demonstrated a transition on one object and started the same work on another, is there an analogous command? We extracted 158 Git command entries from VS Code's English strings, 321 actions from Krita and 879 generic labels from LibreOffice. The pinned [VS Code](https://api.github.com/repos/microsoft/vscode/git/blobs/f2a574ebb785b55f2820b0f16f272964830f8c71), [Krita](https://api.github.com/repos/KDE/krita/git/blobs/7125e828328ec72db40297300469c35ac034b115) and [LibreOffice](https://api.github.com/repos/LibreOffice/core/git/blobs/2e64d771bec89ea18e30c8032d90f6fb688e77a5) blobs remain with the original publishers. The scripts reject inputs with different bytes.

We generated **all** ordered rectangles in the specified language of exact prefix and suffix changes at space boundaries. Each case includes three approved labels followed by an unseen fourth string. Exact words can still coincide when punctuation or order differs. We looked up only the last command on a fixed page of up to 180 catalog entries. In the transfer cases the first two commands came from the source catalog and the last two came from a different one. No split or task identifier was given to the predictor. A rectangle is a deliberately favorable structure, selected for its regularity. Commands outside that structure are the overwhelming majority of addresses in each catalog.

| Source → destination | Target addresses covered | Cases | Original offers | Revised offers | Revised wrong with target present | Original substitute after removal | Revised substitute |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| VS Code → VS Code | 52 of 158 | 504 | 245 | 219 | 0 | 42 | 0 |
| Krita → Krita | 87 of 321 | 568 | 504 | 436 | 0 | 0 | 0 |
| LibreOffice → LibreOffice | 153 of 879 | 2,136 | 1,736 | 1,724 | 0 | 0 | 0 |
| Krita → LibreOffice | 56 of 879 | 110 | 110 | 90 | 0 | 0 | 0 |
| LibreOffice → Krita | 34 of 321 | 110 | 107 | 87 | 0 | 0 | 0 |
| VS Code → Krita | 0 of 321 | 0 | — | — | — | — | — |
| Krita → VS Code | 0 of 158 | 0 | — | — | — | — | — |
| VS Code → LibreOffice | 0 of 879 | 0 | — | — | — | — | — |
| LibreOffice → VS Code | 0 of 158 | 0 | — | — | — | — | — |

The original version offered 2,702 of 3,428 targets. The revised version offered 2,556. Including an unrelated label immediately before the third example left these counts unchanged. That inserted example was specifically chosen to share no words with any of the four. Semantically similar distractions can produce different results. The [private sequence study](QUICK-RESULTS.md) contains wrong predictions.

Changing the intended address into a copy of the preceding label prompted 42 substitute suggestions in the earlier VS Code test. All 42 had the missing command's normalized words. The revised version offered nothing in every removal case. Separately, we toggled a trailing ellipsis on each of the 2,702 original destinations that had received a proposal. The revised policy abstained in all of these perturbations. The revised figures are **after** seeing the failures. These are regression checks, not a fresh test of generalization.

## What changed

Quick choice now requires the same normalized punctuation and mathematical signs on the original and current source. A proposed destination must reproduce the demonstrated destination's marks. Separation by spaces or a middle dot is immaterial. An ellipsis and three ordinary dots have the same normalized form. Duplicate word sets on the visible page still block a shortcut. The original label, not its normalization, is what the person reviews.

This is a deliberately limited defense. The words can still reorder, the same sign in another position can mean something different, and a program can change the behavior behind an unchanged label. The explicit My tools sets group by words only. They show the separate entries for manual review. No system here can infer whether an arbitrary command is safe.

## Reproduce

Use Node, Python 3.10 or newer and a working GitHub CLI. These optional commands fetch source labels. The application never requests them. Keep them outside the source release.

```sh
mkdir -p work/catalogs
gh api repos/microsoft/vscode/git/blobs/f2a574ebb785b55f2820b0f16f272964830f8c71 -H 'Accept: application/vnd.github.raw+json' > work/catalogs/git-labels.json
gh api repos/KDE/krita/git/blobs/7125e828328ec72db40297300469c35ac034b115 -H 'Accept: application/vnd.github.raw+json' > work/catalogs/krita.action
gh api repos/LibreOffice/core/git/blobs/2e64d771bec89ea18e30c8032d90f6fb688e77a5 -H 'Accept: application/vnd.github.raw+json' > work/catalogs/GenericCommands.xcu
node desktop/Research/catalogs.js work/catalogs --check --original
node desktop/Research/catalogs.js work/catalogs --trace --original | python3 -B desktop/Research/catalog-audit.py work/catalogs --original
node desktop/Research/catalogs.js work/catalogs --check
node desktop/Research/catalogs.js work/catalogs --trace | python3 -B desktop/Research/catalog-audit.py work/catalogs
```

The [original version](https://github.com/nazeeh111/one-button/tree/48a6751/desktop/Research) is preserved. The current runner removes marks in original mode to reproduce the original numbers and compares the whole result. The [Python checker](catalog-audit.py) uses the same pinned text reader but independently compares all pairs of original strings to find common prefixes and suffixes. It reconstructs each prediction, the simulated location and the cost relative to the first ordinary path. The optional trace contains catalog positions. The published totals omit the third-party label lists. Times in the JSON price only the group path in milliseconds. A user would also pay for setup, finding the intended screen, information gathering, correction and review.
