// 只使用 Daniel Holden 原版的头文件和公开入口。输入完全来自本机自建 ACCAD 角色姿态库。
// 头文件和 MIT 声明见 .local/resources/mm/57b7250e，生成方式见 tools/get-motion-matching.py。
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cfloat>
#include <algorithm>
#include "character.h"
#include "database.h"
#include "spring.h"
int main(int argc, char** argv){
 if(argc<3) return 2;
 database db;
 database_load(db,argv[1]);
 if(db.nframes()<60 || db.nbones()!=23 || db.ncontacts()!=2) return 3;
 database_build_matching_features(db,.75f,1.f,1.f,1.f,1.5f);
 if(db.nfeatures()!=27) return 4;
 for(int r=0;r<db.nframes();r++)for(int k=0;k<27;k++)
  if(!std::isfinite(db.features(r,k)))return 5;
 database_save_matching_features(db,argv[2]);
 std::fprintf(stderr,"original C++ features: %d ranges %d poses %d dimensions\n",db.nranges(),db.nframes(),db.nfeatures());
 // 验证原始带包围盒的搜索与独立浏览器搜索返回一致，查询为原单位而非标准分。
 if(argc==5){
  FILE *fp=std::fopen(argv[3],"rb"),*out=std::fopen(argv[4],"w");
  if(!fp||!out)return 6;
  array1d<float> q(27);
  int idx,tail,ignore;float penalty;
  while(fscanf(fp,"%d%d%d%f",&idx,&tail,&ignore,&penalty)==4){
   for(int k=0;k<27;k++)if(fscanf(fp,"%f",&q(k))!=1)return 7;
   float cost=FLT_MAX;
   database_search(idx,cost,db,q,penalty,tail,ignore);
   std::fprintf(out,"%d %.10f\n",idx,cost);
  }
  fclose(fp);fclose(out);
 }
 return 0;
}
