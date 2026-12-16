#!/bin/bash
set -euo pipefail

# Couleurs utilisées
BLUE='\033[0;34m'
GREEN='\033[0;32m'
RED='\033[0;31m'
WHITE='\033[0;37m'
YELLOW='\033[0;33m'
NC='\033[0m'   # Aucune couleur

DRY_RUN=false

# Lit l'option --dry-run au lancement
if [ "${1:-}" = "--dry-run" ]; then
    DRY_RUN=true
    echo -e "${YELLOW}[MODE SIMULATION] Aucune commande ne sera exécutée.${NC}"
fi

# Exécute la commande, ou l'affiche en simulation
run() {
    if [ "$DRY_RUN" = true ]; then
        echo -e "${BLUE}[SIMULATION]${NC} $*"
    else
        "$@"
    fi
}

while true; do
    clear
    echo -e "${YELLOW}Menu :"
    echo -e "${YELLOW}1) Mise a jour du système :"
    echo -e "${YELLOW}2) Rapport système :"
    echo -e "${YELLOW}3) Nettoyage"
    echo -e "${YELLOW}4) Sauvegarde"
    echo -e "${YELLOW}5) VM"
    echo -e "${YELLOW}6) PHP/XAMP"
    echo -e "${YELLOW}7) OLLAMA"
    echo -e "${YELLOW}8) Tout arrêter (Fin de session)"
    echo -e "${YELLOW}q) Quitter"
    echo -e "${YELLOW}Choisissez une option : ${NC}"
    read choix

    case $choix in

        1)
            echo -e "${YELLOW}===== Mise à jour système =====${NC}"
            run sudo dnf upgrade -y
            run flatpak update -y
            echo -e "${GREEN}Mise à jour terminée !${NC}"
            read -p "Appuie sur Entrée pour continuer..."
            ;;

        2)
            echo -e "${YELLOW}===== Rapport système =====${NC}"
            echo -e "${BLUE}RAM :${NC} $(free -h | awk '/Mem/ {print $3 " / " $2}')"
            echo -e "${BLUE}CPU :${NC} $(lscpu | grep 'Model name' | cut -d':' -f2 | xargs)"
            echo -e "${BLUE}Mémoire disque :${NC} $(df -h / | awk 'NR==2 {print $3 " / " $2 " (" $5 ")"}')"
            echo -e "${BLUE}IP :${NC} $(hostname -I | awk '{print $1}')"
            echo -e "${GREEN}Rapport système terminé !${NC}"
            read -p "Appuie sur Entrée pour continuer..."
            ;;

        3)
            echo -e "${YELLOW}===== Nettoyage =====${NC}"
            run sudo dnf autoremove -y
            run sudo dnf clean all
            run sudo journalctl --vacuum-time=7d
            run flatpak uninstall --unused -y

            if [ -d "$HOME/.local/share/Trash/files" ]; then
                run rm -rf "$HOME/.local/share/Trash/files/"*
                run rm -rf "$HOME/.local/share/Trash/info/"*
                echo -e "${GREEN}Corbeille vidée avec succès !${NC}"
            else
                echo -e "${WHITE}Aucune corbeille trouvée ou déjà vide.${NC}"
            fi

            echo -e "${GREEN}Nettoyage terminé !${NC}"
            read -p "Appuie sur Entrée pour continuer..."
            ;;

        4)
            DEST="/run/media/valentin/valen-usb"

            if [ ! -d "$DEST" ]; then
                echo -e "${RED}Clé USB 'valen-usb' introuvable. Branche-la et réessaie.${NC}"
            else
                echo -e "${BLUE}Clé détectée : $DEST${NC}"
                echo -e "${BLUE}Espace libre sur la clé :${NC} $(df -h "$DEST" | awk 'NR==2 {print $4}')"
                echo -e "${BLUE}Taille de ton home :${NC} $(du -sh --exclude=.cache "$HOME" 2>/dev/null | cut -f1)"
                read -p "Lancer la sauvegarde ? (o/n) : " rep
                if [ "$rep" = "o" ]; then
                    mkdir -p "$DEST/sauvegarde_home"
                    run rsync -avh --progress --exclude='.cache' "$HOME/" "$DEST/sauvegarde_home/"
                    run sync
                    echo -e "${GREEN}Sauvegarde terminée !${NC}"
                else
                    echo -e "${YELLOW}Sauvegarde annulée.${NC}"
                fi
            fi
            read -p "Appuie sur Entrée pour continuer..."
            ;;

        5)
            VIRSH="virsh -c qemu:///system"
            run sudo systemctl start libvirtd
            echo -e "${BLUE}Choisissez la VM :${NC}"
            select VM_NAME in $($VIRSH list --all --name); do
                break
            done

            while true; do
                echo -e "${YELLOW}===== VM : $VM_NAME =====${NC}"
                echo "1) Lancer la VM"
                echo "2) Éteindre la VM"
                echo "3) Forcer l'arrêt de la VM"
                echo "r) Retour"
                read -p "Choisissez une option : " choix_vm

                case "$choix_vm" in
                    1)
                        run $VIRSH start "$VM_NAME"
                        sleep 2
                        run virt-viewer --connect qemu:///system "$VM_NAME" & disown
                        read -p "Appuie sur Entrée pour continuer..."
                        ;;
                    2)
                        run $VIRSH shutdown "$VM_NAME"
                        echo "Extinction en cours..."
                        sleep 10
                        run sudo systemctl stop libvirtd.service libvirtd.socket libvirtd-ro.socket libvirtd-admin.socket
                        read -p "Appuie sur Entrée pour continuer..."
                        ;;
                    3)
                        run $VIRSH destroy "$VM_NAME"
                        run sudo systemctl stop libvirtd.service libvirtd.socket libvirtd-ro.socket libvirtd-admin.socket
                        read -p "Appuie sur Entrée pour continuer..."
                        ;;
                    r)
                        break
                        ;;
                    *)
                        echo -e "${RED}Option invalide.${NC}"
                        ;;
                esac
            done
            ;;

        6)
            echo -e "${YELLOW}===== Projets Htdocs (XAMPP + VSCodium) =====${NC}"

            echo -e "${BLUE}Démarrage de XAMPP...${NC}"
            sudo /opt/lampp/lampp start > /dev/null 2>&1

            echo -e "${BLUE}Choisissez le projet à ouvrir :${NC}"
            # On se place dans htdocs et on liste uniquement les dossiers (projets)
            cd /opt/lampp/htdocs/
            select PROJET in */; do
                break
            done

            if [ -n "$PROJET" ]; then
                CHEMIN_PROJET="/opt/lampp/htdocs/$PROJET"
                echo -e "${BLUE}Ouverture de $PROJET dans VSCodium...${NC}"
                flatpak run com.vscodium.codium "$CHEMIN_PROJET" > /dev/null 2>&1 &
                echo -e "${GREEN}Projet $PROJET ouvert avec succès !${NC}"
            else
                echo -e "${RED}Aucun projet sélectionné.${NC}"
            fi

            read -p "Appuie sur Entrée pour continuer..."
            ;;

        7)
            if ! command -v ollama &> /dev/null; then
                echo -e "${RED}Ollama n'est pas installé sur cette machine.${NC}"
                read -p "Appuie sur Entrée pour continuer..."
                continue
            fi
            run sudo systemctl start ollama
            echo -e "${BLUE}Choisissez le modèle à ouvrir :${NC}"
            select MODEL in $(ollama list | awk 'NR>1 {print $1}') "Télécharger un nouveau modèle" "Importer un modèle local (.gguf)"; do
                break
            done

            if [ "${MODEL:-}" = "Télécharger un nouveau modèle" ]; then
                read -p "Nom du modèle (ex: llama3.2, mistral) : " NEW_MODEL
                [ -n "${NEW_MODEL:-}" ] && run ollama pull "$NEW_MODEL"
                read -p "Appuie sur Entrée pour continuer..."
                continue
            fi

            if [ "${MODEL:-}" = "Importer un modèle local (.gguf)" ]; then
                echo -e "${BLUE}Choisissez le fichier .gguf à importer :${NC}"
                select GGUF in $(find "$HOME/.lmstudio/models" "$HOME/.var/app/ai.lmstudio.lm-studio/.lmstudio/models" "$HOME/Téléchargements" "$HOME/Downloads" -name "*.gguf" ! -name "*mmproj*" 2>/dev/null); do
                    break
                done

                if [ -n "${GGUF:-}" ]; then
                    read -p "Nom à donner dans Ollama : " NAME
                    echo "FROM \"$GGUF\"" > /tmp/Modelfile
                    run ollama create "${NAME:-mon-modele}" -f /tmp/Modelfile
                    rm -f /tmp/Modelfile
                else
                    echo -e "${RED}Aucun fichier .gguf sélectionné ou trouvé.${NC}"
                fi
                read -p "Appuie sur Entrée pour continuer..."
                continue
            fi

            if [ -z "${MODEL:-}" ]; then
                echo -e "${RED}Aucun modèle trouvé.${NC}"
                read -p "Appuie sur Entrée pour continuer..."
                continue
            fi

            while true; do
                echo -e "${YELLOW}===== OLLAMA : $MODEL =====${NC}"
                echo "1) Lancer normalement (CLI Ollama)"
                echo "3) Lancer avec Pi"
                echo "2) Éteindre OLLAMA"
                echo "r) Retour"
                read -p "Choisissez une option : " choix_modele

                case "${choix_modele:-}" in
                    1) run ollama run --hidethinking "$MODEL" ;;
                    2) run sudo systemctl stop ollama ; break ;;
                    3)
                        run ollama launch pi --model "$MODEL" 2>/dev/null || run pi --model "$MODEL"
                        read -p "Appuie sur Entrée pour continuer..."
                        ;;
                    r) break ;;
                    *) echo -e "${RED}Option invalide.${NC}" ;;
                esac
            done
            ;;

        8)
            echo -e "${YELLOW}===== Arrêt de tous les services =====${NC}"

            echo -e "${BLUE}Arrêt de XAMPP...${NC}"
            run sudo /opt/lampp/lampp stop > /dev/null 2>&1 || true

            echo -e "${BLUE}Arrêt d'Ollama...${NC}"
            run sudo systemctl stop ollama 2>/dev/null || true

            echo -e "${BLUE}Arrêt de Libvirt (VM)...${NC}"
            run sudo systemctl stop libvirtd.service libvirtd.socket libvirtd-ro.socket libvirtd-admin.socket 2>/dev/null || true

            echo -e "${GREEN}Tous les services sont coupés. Tu peux éteindre ton PC !${NC}"
            read -p "Appuie sur Entrée pour continuer..."
            ;;

        q)
            echo -e "${YELLOW}Exit${NC}"
            break
            ;;

        *)
            echo -e "${RED}Option invalide, veuillez réessayer !${NC}"
            ;;
    esac
done
