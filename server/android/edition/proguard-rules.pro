# Ce que la réduction du code ne peut pas deviner : ce qui est appelé par son nom. Tout le reste peut être raccourci, fondu ou retiré.

# La bibliothèque d'écoute. Son code natif lit les réglages champ par champ et crée ses résultats en cherchant les noms Java ;
# NativeQuranVoice la trouve aussi par son nom (Class.forName), pour que l'application s'assemble sans elle.
-keep class com.k2fsa.sherpa.onnx.** { *; }

# Les méthodes natives : la bibliothèque les cherche sous leur nom et celui de leur classe.
-keepclasseswithmembernames,includedescriptorclasses class * { native <methods>; }

# Les écrans, services, récepteurs et fournisseurs du manifeste n'ont pas besoin de règle : l'outil d'Android en écrit une pour chacun.
# androidx.webkit, qui relie la page à l'application, apporte les siennes. check_package.py contrôle dans le paquet fini que tout cela est bien là.
