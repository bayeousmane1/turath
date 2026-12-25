#!/usr/bin/env bash
# La foule : 60 appareils demandent en même temps les 7 récitations d'une qaṣîda, puis 20 en demandent 3 sur 10. Rien n'est donné deux fois.
set -euo pipefail
p() { psql "$DOLLU_PG" -v ON_ERROR_STOP=1 -qAt "$@"; }
A=$(printf 'F%.0s' {1..24})
C=$(p -c "select public.community_dollu('new','{\"admin\":\"$A\",\"k\":\"q\",\"t\":\"La foule\",\"textes\":[{\"id\":\"texteaaa\",\"t\":\"Un\",\"n\":0,\"g\":7},{\"id\":\"textebbb\",\"t\":\"Deux\",\"n\":0,\"g\":10}]}')->>'c'")
un() { p -c "select public.community_dollu('take','{\"c\":\"$C\",\"dev\":\"appareil-de-la-foule-$1-$2\",\"i\":\"$3\",\"x\":$4}')->>'ok'"; }
export -f un p; export DOLLU_PG C
ok=$(seq 60 | xargs -P 30 -I{} bash -c 'un a {} texteaaa 1' | grep -c 1 || true)
ok3=$(seq 20 | xargs -P 20 -I{} bash -c 'un b {} textebbb 3' | grep -c 1 || true)
pris=$(p -c "select string_agg(t->>'pris',',' order by t->>'id') from jsonb_array_elements(public.community_dollu('get','{\"c\":\"$C\"}')->'textes') t")
test "$ok" = 7 && test "$ok3" = 3 && test "$pris" = "7,9"
p -c "select public.community_dollu('close','{\"c\":\"$C\",\"admin\":\"$A\"}')" >/dev/null
echo "PASS foule : 80 demandes simultanées, 7 sur 7 puis 9 sur 10 données, aucune en double"
