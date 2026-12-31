"""Every Indian city and town in GeoNames with 1,000+ people (CC BY 4.0, via the all-the-cities package), current names, and a groundwater TDS estimate.
The estimate is kriging (a Gaussian process over the map) from Central Ground Water Board averages for 74 cities, as compiled by helloboon.com/water-quality-tds."""
import json,re,unicodedata,numpy as np
from sklearn.gaussian_process import GaussianProcessRegressor as GP
from sklearn.gaussian_process.kernels import RBF,WhiteKernel,ConstantKernel as K
ST={'01':'Andaman and Nicobar Islands','02':'Andhra Pradesh','03':'Assam','05':'Chandigarh','06':'Dadra and Nagar Haveli and Daman and Diu','07':'Delhi','09':'Gujarat','10':'Haryana','11':'Himachal Pradesh','12':'Jammu and Kashmir','13':'Kerala','14':'Lakshadweep','16':'Maharashtra','17':'Manipur','18':'Meghalaya','19':'Karnataka','20':'Nagaland','21':'Odisha','22':'Puducherry','23':'Punjab','24':'Rajasthan','25':'Tamil Nadu','26':'Tripura','28':'West Bengal','29':'Sikkim','30':'Arunachal Pradesh','31':'Mizoram','32':'Dadra and Nagar Haveli and Daman and Diu','33':'Goa','34':'Bihar','35':'Madhya Pradesh','36':'Uttar Pradesh','37':'Chhattisgarh','38':'Jharkhand','39':'Uttarakhand','40':'Telangana','41':'Ladakh'}
NEW={'Cochin':'Kochi','Mysore':'Mysuru','Hubli':'Hubballi-Dharwad','Gulbarga':'Kalaburagi','Belgaum':'Belagavi','Bijapur|Karnataka':'Vijayapura','Bellary':'Ballari','Mangalore':'Mangaluru','Shimoga':'Shivamogga','Tumkur':'Tumakuru','Hospet':'Hosapete','Chikmagalur':'Chikkamagaluru','Bhubaneshwar':'Bhubaneswar','Raurkela':'Rourkela','Haora':'Howrah','Barddhaman':'Bardhaman','Dehra Dun':'Dehradun','Bokaro':'Bokaro Steel City','Aurangabad|Maharashtra':'Chhatrapati Sambhajinagar (Aurangabad)','Osmanabad':'Dharashiv (Osmanabad)','Ahmednagar':'Ahilyanagar (Ahmednagar)','Ahmadnagar':'Ahilyanagar (Ahmednagar)','Tiruchchirappalli':'Tiruchirappalli','Tiruppur':'Tiruppur','Thoothukudi':'Thoothukudi','Tuticorin':'Thoothukudi','Gurgaon':'Gurugram','Port Blair':'Sri Vijaya Puram (Port Blair)','Madgaon':'Margao','Rajahmundry':'Rajamahendravaram','Faizabad':'Ayodhya (Faizabad)','Allahabad':'Prayagraj','Calicut':'Kozhikode','Trichur':'Thrissur','Alleppey':'Alappuzha','Palghat':'Palakkad','Cannanore':'Kannur','Kanchipuram':'Kanchipuram','Nowrangapur':'Nabarangpur','Baleshwar':'Balasore','Baleshwar Town':'Balasore','Brahmapur':'Berhampur','Gandhidham':'Gandhidham','Mahesana':'Mehsana','Ingraj Bazar':'Malda','English Bazar':'Malda','Sasaram':'Sasaram','Nasik':'Nashik','Vizianagaram':'Vizianagaram','Cuddapah':'Kadapa','Rishikesh':'Rishikesh','Saiha':'Siaha','Pathankot':'Pathankot','Dod Ballapur':'Doddaballapura'}
asc=lambda s:''.join(c for c in unicodedata.normalize('NFKD',s) if not unicodedata.combining(c)).replace('’',"'")
slug=lambda s:re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
rows=[]
for n,a,p,la,lo,fc,alt in json.load(open('/tmp/geo.json')):
    if a not in ST or fc in('PPLX','PPLQ'): continue
    n=asc(n); s=ST[a]; n=NEW.get(f'{n}|{s}',NEW.get(n,n)); rows.append([n,s,p or 0,round(la,3),round(lo,3)])
BAD={('Gorakhpur','Haryana'),('Nabarangpur','Odisha'),('Bilimora','Gujarat'),('Punasa','Madhya Pradesh')}  # GeoNames gives these a population far too big for the town
rows=[[('Chandrapur' if n=='Chanda' else n),s,0 if (n,s) in BAD else p,la,lo] for n,s,p,la,lo in rows if (n,s)!=('Dhulia','Maharashtra')]
rows.sort(key=lambda r:-r[2]); seen={}; 
for r in rows:                                  # same name in the same state within 25 km is the same place
    k=(slug(r[0]),r[1])
    if k in seen and np.hypot(seen[k][3]-r[3],seen[k][4]-r[4])<.25: continue
    if k in seen: r[0]+=f' ({r[3]:.1f}°N)'; k=(slug(r[0]),r[1])
    seen.setdefault(k,r)
# main cities GeoNames files under another name or leaves out
MISS=[('Dahod','Gujarat',130503,22.84,74.26),('Dhule','Maharashtra',375559,20.90,74.77),('Purulia','West Bengal',121067,23.33,86.36),('Mohali','Punjab',176170,30.70,76.72),('Pimpri-Chinchwad','Maharashtra',1727692,18.63,73.80),('Vasai-Virar','Maharashtra',1222390,19.39,72.84),('Bhiwandi','Maharashtra',709665,19.30,73.06),('Dombivli','Maharashtra',1247327,19.22,73.09),('Kalyan','Maharashtra',1247327,19.24,73.13),('Greater Noida','Uttar Pradesh',102054,28.47,77.50),('Noida','Uttar Pradesh',637272,28.57,77.33),('Rudrapur','Uttarakhand',140857,28.97,79.40),('Panchkula','Haryana',211355,30.69,76.85),('Gandhinagar','Gujarat',206167,23.22,72.65),('Sangli','Maharashtra',502793,16.86,74.57),('Malappuram','Kerala',101386,11.05,76.07),('Namchi','Sikkim',12190,27.17,88.36),('Thane','Maharashtra',1841488,19.20,72.97),('Amaravati','Andhra Pradesh',0,16.57,80.36),('Silvassa','Dadra and Nagar Haveli and Daman and Diu',98265,20.27,73.01),('Jorhat','Assam',153889,26.75,94.22),('Bihar Sharif','Bihar',297268,25.20,85.52),('Hosur','Tamil Nadu',245354,12.74,77.83),('Haldia','West Bengal',200762,22.06,88.07)]
for n,s,p,la,lo in MISS:
    if (slug(n),s) not in seen: seen[(slug(n),s)]=[n,s,p,la,lo]
R=list(seen.values()); idx={(r[0].split(' (')[0].lower(),r[1]):r for r in R}
CG='Surat|Gujarat|1801;Ahmedabad|Gujarat|1731;Visakhapatnam|Andhra Pradesh|1448;Jodhpur|Rajasthan|1303;Chhatrapati Sambhajinagar|Maharashtra|1235;Salem|Tamil Nadu|1225;Hyderabad|Telangana|1207;Agra|Uttar Pradesh|1200;Ajmer|Rajasthan|1170;Tiruchirappalli|Tamil Nadu|1119;Rajkot|Gujarat|1100;Solapur|Maharashtra|1086;Gurugram|Haryana|1080;Nellore|Andhra Pradesh|1047;Jaipur|Rajasthan|1014;Guntur|Andhra Pradesh|1000;Delhi|Delhi|994;Coimbatore|Tamil Nadu|960;Faridabad|Haryana|950;Aligarh|Uttar Pradesh|919;Madurai|Tamil Nadu|900;Kolkata|West Bengal|896;Vijayawada|Andhra Pradesh|879;Kota|Rajasthan|845;Hubballi-Dharwad|Karnataka|829;Udaipur|Rajasthan|819;Nashik|Maharashtra|800;Vadodara|Gujarat|800;Chennai|Tamil Nadu|780;Warangal|Telangana|772;Tirupati|Andhra Pradesh|736;Mumbai|Maharashtra|719;Indore|Madhya Pradesh|700;Ghaziabad|Uttar Pradesh|696;Kanpur|Uttar Pradesh|650;Noida|Uttar Pradesh|640;Nagpur|Maharashtra|622;Mysuru|Karnataka|610;Gwalior|Madhya Pradesh|605;Pune|Maharashtra|592;Dhanbad|Jharkhand|583;Raipur|Chhattisgarh|560;Chandigarh|Chandigarh|541;Bengaluru|Karnataka|520;Belagavi|Karnataka|515;Ludhiana|Punjab|503;Patna|Bihar|500;Bhopal|Madhya Pradesh|500;Varanasi|Uttar Pradesh|499;Amritsar|Punjab|491;Jabalpur|Madhya Pradesh|475;Prayagraj|Uttar Pradesh|474;Jalandhar|Punjab|461;Thane|Maharashtra|456;Meerut|Uttar Pradesh|402;Lucknow|Uttar Pradesh|371;Jammu|Jammu and Kashmir|350;Jamshedpur|Jharkhand|339;Bareilly|Uttar Pradesh|335;Kolhapur|Maharashtra|331;Bhagalpur|Bihar|328;Gorakhpur|Uttar Pradesh|314;Srinagar|Jammu and Kashmir|287;Cuttack|Odisha|278;Siliguri|West Bengal|269;Ranchi|Jharkhand|230;Thiruvananthapuram|Kerala|225;Panaji|Goa|210;Kochi|Kerala|201;Bhubaneswar|Odisha|200;Guwahati|Assam|190;Dehradun|Uttarakhand|140;Thrissur|Kerala|120;Mangaluru|Karnataka|70'
cg=[x.split('|') for x in CG.split(';')]; miss=[c for c in cg if (c[0].lower(),c[1]) not in idx]; print('CGWB cities',len(cg),'not matched',miss)
cg=[c for c in cg if c not in miss]; X=np.array([[idx[(c[0].lower(),c[1])][3],idx[(c[0].lower(),c[1])][4]*.93] for c in cg]); y=np.log([float(c[2]) for c in cg]); m=y.mean()
k=K(.3)*RBF(3,(.8,15))+WhiteKernel(.1,(.01,.6)); g=GP(k,normalize_y=False,n_restarts_optimizer=4,random_state=0).fit(X,y-m); print(g.kernel_)
e=[];cov=[]
for i in range(len(y)):
    o=np.arange(len(y))!=i; h=GP(g.kernel_,optimizer=None).fit(X[o],y[o]-y[o].mean()); q,s=h.predict(X[i:i+1],return_std=True); q=q[0]+y[o].mean(); e.append(q-y[i]); cov.append(abs(q-y[i])<1.28*s[0])
base=np.median(np.abs([y[np.arange(len(y))!=i].mean()-y[i] for i in range(len(y))])); loo=dict(cities=len(y),typical_error_pct=round(float(np.expm1(np.median(np.abs(e)))*100)),national_average_error_pct=round(float(np.expm1(base)*100)),inside_80_range=round(float(np.mean(cov)),2)); print(loo)
q,s=g.predict(np.array([[r[3],r[4]*.93] for r in R]),return_std=True); q+=m
GUIDE={('Delhi','Delhi'):[300,700],('Mumbai','Maharashtra'):[80,200],('Bengaluru','Karnataka'):[150,400],('Chennai','Tamil Nadu'):[300,600],('Hyderabad','Telangana'):[200,500],('Pune','Maharashtra'):[100,250],('Kolkata','West Bengal'):[200,400],('Srinagar','Jammu and Kashmir'):[220,260]}
SRC={'Pune':'boon','Kolkata':'boon','Srinagar':'iwa'}
BIS={'Mumbai':[0,10,0],'Hyderabad':[1,10,1],'Bhubaneswar':[1,10,1],'Ranchi':[1,10,4],'Raipur':[5,10,3],'Amaravati':[6,10,7],'Shimla':[9,10,1],'Chandigarh':[10,10,2],'Thiruvananthapuram':[10,10,3],'Patna':[10,10,4],'Bhopal':[10,10,4],'Guwahati':[10,10,5],'Bengaluru':[10,10,5],'Gandhinagar':[10,10,5],'Lucknow':[10,10,6],'Jammu':[10,10,6],'Jaipur':[10,10,7],'Dehradun':[10,10,7],'Chennai':[10,10,9],'Kolkata':[9,9,10],'Delhi':[11,11,19]}
measured={(c[0].lower(),c[1]):int(c[2]) for c in cg}; names={}
for r in R: names[slug(r[0].split(' (')[0])]=names.get(slug(r[0].split(' (')[0]),0)+1
out={}; ids=set(); tap={}; bis={}; gw={}
for r,a,b in zip(R,q,s):
    base=r[0].split(' (')[0]; i=slug(base)
    if i in ids: i=slug(base+' '+r[1])
    if i in ids: i=slug(r[0]+' '+r[1])
    if i in ids: continue
    ids.add(i); out.setdefault(r[1],[]).append([i,r[0],r[3],r[4],r[2],int(round(np.exp(a))),round(float(b),2)])
    if (base,r[1]) in GUIDE: tap[i]=GUIDE[(base,r[1])]+[SRC.get(base,'alkin')]
    if base in BIS and r[2]>=(0 if base=='Amaravati' else 50000) and base not in [v[3] for v in bis.values()]: bis[i]=BIS[base]+[base]
    if (base.lower(),r[1]) in measured: gw[i]=measured[(base.lower(),r[1])]
for v in out.values(): v.sort(key=lambda c:c[1])
json.dump(dict(states=dict(sorted(out.items())),tap=tap,bis=bis,gw=gw,kriging=loo),open('data/cities.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out),'states',sum(map(len,out.values())),'places; bis',len(bis),'tap',tap.keys(),'gw',len(gw)); print({k:len(v) for k,v in out.items()})
old="Agra Ajmer Akola Aligarh Amravati Amritsar Anand Asansol Bareilly Bardhaman Belagavi Berhampur Bhavnagar Bhiwandi Bhopal Bikaner Bilaspur Bhilai Coimbatore Dahod Dhule Dombivli Durgapur Erode Jhansi Kakinada Kannur Karimnagar Karnal Kollam Kumbakonam Kurnool Malappuram Mathura Mohali Moradabad Nanded Nadiad Pimpri-Chinchwad Puducherry Purulia Rajamahendravaram Rourkela Ratlam Raichur Saharanpur Sangli Tiruvannamalai Ujjain Vijayapura Vasai-Virar Vellore Itanagar Gangtok Aizawl Kohima Imphal Shillong Leh Kavaratti Daman Hamirpur Tezpur Udupi Hassan Vapi Rishikesh Jagdalpur".split(); al={c[1].split(' (')[0] for v in out.values() for c in v}; print('absent:',[o for o in old if o not in al])
