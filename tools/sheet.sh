# contact sheet: tools/sheet.sh out.png a b c d e f  (names in shots/)
out=$1; shift; in=(); for n in "$@"; do in+=(-i "shots/$n.png"); done
c=${#in[@]}; n=$((c/2)); f=""; for ((i=0;i<n;i++)); do f+="[$i]scale=720:-2[a$i];"; done
l=""; for ((i=0;i<n;i++)); do l+="[a$i]"; done
lay=""; for ((i=0;i<n;i++)); do x=$([ $((i%2)) = 1 ] && echo "w0" || echo 0); r=$((i/2)); y=0; for ((j=0;j<r;j++)); do y=$([ "$y" = 0 ] && echo "h0" || echo "$y+h0"); done; lay+="${x}_${y}|"; done
ffmpeg -y -loglevel error "${in[@]}" -filter_complex "$f${l}xstack=inputs=$n:layout=${lay%|}:fill=black" -frames:v 1 "shots/$out"
