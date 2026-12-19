/**
 * Salt-Level Equivalence & Jan Aushadhi Generic Switching Engine.
 * Enforces strict matching on:
 *   - normalized active salt signature (including all FDC components)
 *   - exact strength
 *   - exact dosage form
 *   - exact release profile (blocks IR <-> SR/DR/DSR mismatch!)
 *   - cold-chain storage class
 */

export function getEquivalenceReport(targetSku, catalog, pharmacies = []) {
  const target = catalog.find((c) => c.sku === targetSku);
  if (!target) {
    return { target: null, safeAlternatives: [], blockedCandidates: [] };
  }

  const safeAlternatives = [];
  const blockedCandidates = [];

  for (const candidate of catalog) {
    if (candidate.sku === target.sku) continue;

    const sameSalt = candidate.saltKey === target.saltKey;
    const partialSalt =
      !sameSalt &&
      (candidate.saltKey.includes(target.saltKey.split(':')[0]) ||
        target.saltKey.includes(candidate.saltKey.split(':')[0]));

    if (!sameSalt && !partialSalt) continue;

    const blockers = [];
    if (!sameSalt) {
      blockers.push(
        `Composition / FDC mismatch: prescribed "${target.composition}" vs "${candidate.composition}".`
      );
    }
    if (candidate.dosageForm !== target.dosageForm) {
      blockers.push(`Dosage form mismatch: ${target.dosageForm} vs ${candidate.dosageForm}.`);
    }
    if (candidate.releaseProfile !== target.releaseProfile) {
      blockers.push(
        `Release profile mismatch: prescribed ${target.releaseProfile} vs ${candidate.releaseProfile} (absorption/dosing risk).`
      );
    }
    if (candidate.coldChain !== target.coldChain) {
      blockers.push(`Cold-chain storage class mismatch.`);
    }

    const nearbyStockCount = countAvailablePharmacies(candidate.sku, pharmacies);
    const mrpDelta = Number((target.mrp - candidate.mrp).toFixed(2));
    const savingsPct = target.mrp > 0 ? Math.round((mrpDelta / target.mrp) * 100) : 0;

    if (blockers.length === 0) {
      safeAlternatives.push({
        ...candidate,
        mrpSavings: mrpDelta,
        savingsPct,
        requiresPharmacistSignOff:
          target.schedule === 'H1' || target.schedule === 'H' || target.coldChain,
        switchGuidance: target.coldChain
          ? 'Biosimilar / cold-chain switch requires explicit pharmacist or prescriber confirmation.'
          : candidate.tier === 'jan_aushadhi'
            ? 'Verified PMBJP Jan Aushadhi exact salt equivalent.'
            : 'Exact active salt, strength, dosage form & release profile match.',
        nearbyStockCount,
      });
    } else {
      blockedCandidates.push({
        sku: candidate.sku,
        brandName: candidate.brandName,
        composition: candidate.composition,
        releaseProfile: candidate.releaseProfile,
        mrp: candidate.mrp,
        reason: blockers.join(' '),
      });
    }
  }

  safeAlternatives.sort((a, b) => a.mrp - b.mrp);

  return {
    target,
    safeAlternatives,
    blockedCandidates,
    bestSavingsOption: safeAlternatives[0] || null,
  };
}

function countAvailablePharmacies(sku, pharmacies) {
  let count = 0;
  for (const ph of pharmacies) {
    const slot = ph.inventory[sku];
    if (slot && slot.qty - slot.held > 0) count++;
  }
  return count;
}

export function resolveEffectiveSku(item, catalog) {
  if (item.selectedSku && catalog.some((c) => c.sku === item.selectedSku)) {
    return item.selectedSku;
  }
  return item.sku;
}
