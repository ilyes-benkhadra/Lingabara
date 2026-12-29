import org.languagetool.*; import org.languagetool.rules.*; import java.nio.file.*; import java.util.*;
public class Check { public static void main(String[] a) throws Exception {
  Language l = Languages.getLanguageForShortCode(a[0]); JLanguageTool t = new JLanguageTool(l);
  for (int i=2;i<a.length;i++) t.disableRule(a[i]);
  for (String s : Files.readAllLines(Paths.get(a[1]))) { String[] p = s.split("\t",2); if (p.length<2) continue;
    for (RuleMatch m : t.check(p[1])) { String w=p[1].substring(m.getFromPos(),m.getToPos());
      List<String> r=m.getSuggestedReplacements(); System.out.println(p[0]+"\t"+m.getRule().getId()+"\t["+w+"]→"+r.subList(0,Math.min(3,r.size()))+"\t"+p[1]); } } } }
