import{i as e}from"./rolldown-runtime-Dd_uD5pT.js";import{d as t,i as n,n as r,o as i,p as a,t as o,u as s}from"./client-BRh04vr8.js";import{$ as c,$t as l,A as u,Dt as d,E as f,H as p,J as m,Jt as ee,K as h,Kt as g,Lt as _,M as v,Nt as y,O as b,Ot as x,R as S,Rt as C,S as te,St as ne,Tt as w,Ut as T,V as E,W as re,a as ie,at as ae,dt as D,en as O,g as k,i as A,in as oe,it as j,j as M,lt as N,m as P,mt as F,n as I,nn as L,nt as se,ot as R,p as ce,q as z,r as B,rn as le,st as ue,t as V,tn as H,u as U,un as de,w as W,wt as G}from"./index-CivfPfTc.js";import{t as K}from"./logoApi-CBwpc0lY.js";import{t as fe}from"./usePortalInfo-DomsQ74K.js";var q=e(de(),1),pe=[],me=()=>{let{hasPermission:e,hasAnyPermission:t,hasAllPermissions:n,hasModuleAccess:r,isSuperAdmin:i,loading:o}=A();return{menuItems:(0,q.useMemo)(()=>o?pe:I(B,a(),{hasPermission:e,hasAnyPermission:t,hasAllPermissions:n,hasModuleAccess:r,isSuperAdmin:i}),[o,e,t,n,r,i]),loading:o}},he={"super-admin":{primary:`#0FA3A3`,light:`#2CC2B8`,mid:`#6FE0D6`,dark:`#0B7C7C`,pale:`#E6FBFA`,soft:`#F0FDF4`,border:`#CDEFEA`,gradient:`linear-gradient(135deg, #2CC2B8, #0FA3A3)`,accent:`#10B981`,label:`Super Admin`},admin:{primary:`#2D6FE8`,light:`#5A95F6`,mid:`#8BB7FF`,dark:`#1E5AD1`,pale:`#EAF3FF`,soft:`#F2F7FC`,border:`#D7E7FF`,gradient:`linear-gradient(135deg,#2D6FE8,#5A95F6)`,accent:`#7C3AED`,label:`Admin Portal`},sales:{primary:`#7C3AED`,light:`#A78BFA`,mid:`#C4B5FD`,dark:`#5B21B6`,pale:`#F3E8FF`,soft:`#FAF5FF`,border:`#E9D5FF`,gradient:`linear-gradient(135deg,#7C3AED,#EC4899)`,accent:`#F59E0B`,label:`Sales Workspace`},warehouse:{primary:`#0FA3A3`,light:`#2CC2B8`,mid:`#6FE0D6`,dark:`#0B7C7C`,pale:`#E6FBFA`,soft:`#F2FCFB`,border:`#CDEFEA`,gradient:`linear-gradient(135deg,#0FA3A3,#22C55E)`,accent:`#F97316`,label:`Warehouse Portal`},finance:{primary:`#15803D`,light:`#4ADE80`,mid:`#86EFAC`,dark:`#166534`,pale:`#DCFCE7`,soft:`#F0FDF4`,border:`#CDEBD5`,gradient:`linear-gradient(135deg,#15803D,#10B981)`,accent:`#0EA5E9`,label:`Finance Portal`},support:{primary:`#0891B2`,light:`#22D3EE`,mid:`#67E8F9`,dark:`#0E7490`,pale:`#CFFAFE`,soft:`#ECFEFF`,border:`#CBEFF5`,gradient:`linear-gradient(135deg,#0891B2,#6366F1)`,accent:`#F43F5E`,label:`Support Workspace`},default:{primary:`#6366F1`,light:`#818CF8`,mid:`#A5B4FC`,dark:`#4338CA`,pale:`#EEF0FF`,soft:`#F7F7FF`,border:`#E4E7F5`,gradient:`linear-gradient(135deg,#6366F1,#8B5CF6)`,accent:`#EC4899`,label:`Portal`}};function ge(){let e=a(),t=e===`superadmin`?`super-admin`:e??`default`,n=he[t];return{role:t,theme:n,cssVars:(0,q.useMemo)(()=>({"--portal-primary":n.primary,"--portal-light":n.light,"--portal-mid":n.mid,"--portal-dark":n.dark,"--portal-pale":n.pale,"--portal-soft":n.soft,"--portal-border":n.border,"--portal-gradient":n.gradient,"--portal-accent":n.accent,"--portal-label":n.label}),[n])}}var _e=e=>{let t=new FormData;return e.logo&&t.append(`logo`,e.logo),e.favicon&&t.append(`favicon`,e.favicon),t.append(`title`,e.title),t.append(`status`,e.status?`1`:`0`),t.append(`type`,e.type),t},ve={getAll:()=>o.get(`/header`),add:e=>o.post(`/header/add`,_e(e),{headers:{"Content-Type":`multipart/form-data`}}),update:(e,t)=>o.post(`/header/update/${e}`,_e(t),{headers:{"Content-Type":`multipart/form-data`}}),delete:e=>o.delete(`/header/delete/${e}`),globalSearch:e=>o.post(`/global-search`,e)};function ye(e){return l({tag:`svg`,attr:{viewBox:`0 0 512 512`},child:[{tag:`path`,attr:{fill:`none`,strokeLinecap:`round`,strokeLinejoin:`round`,strokeWidth:`32`,d:`M262.29 192.31a64 64 0 1 0 57.4 57.4 64.13 64.13 0 0 0-57.4-57.4M416.39 256a154 154 0 0 1-1.53 20.79l45.21 35.46a10.81 10.81 0 0 1 2.45 13.75l-42.77 74a10.81 10.81 0 0 1-13.14 4.59l-44.9-18.08a16.11 16.11 0 0 0-15.17 1.75A164.5 164.5 0 0 1 325 400.8a15.94 15.94 0 0 0-8.82 12.14l-6.73 47.89a11.08 11.08 0 0 1-10.68 9.17h-85.54a11.11 11.11 0 0 1-10.69-8.87l-6.72-47.82a16.07 16.07 0 0 0-9-12.22 155 155 0 0 1-21.46-12.57 16 16 0 0 0-15.11-1.71l-44.89 18.07a10.81 10.81 0 0 1-13.14-4.58l-42.77-74a10.8 10.8 0 0 1 2.45-13.75l38.21-30a16.05 16.05 0 0 0 6-14.08c-.36-4.17-.58-8.33-.58-12.5s.21-8.27.58-12.35a16 16 0 0 0-6.07-13.94l-38.19-30A10.81 10.81 0 0 1 49.48 186l42.77-74a10.81 10.81 0 0 1 13.14-4.59l44.9 18.08a16.11 16.11 0 0 0 15.17-1.75A164.5 164.5 0 0 1 187 111.2a15.94 15.94 0 0 0 8.82-12.14l6.73-47.89A11.08 11.08 0 0 1 213.23 42h85.54a11.11 11.11 0 0 1 10.69 8.87l6.72 47.82a16.07 16.07 0 0 0 9 12.22 155 155 0 0 1 21.46 12.57 16 16 0 0 0 15.11 1.71l44.89-18.07a10.81 10.81 0 0 1 13.14 4.58l42.77 74a10.8 10.8 0 0 1-2.45 13.75l-38.21 30a16.05 16.05 0 0 0-6.05 14.08c.33 4.14.55 8.3.55 12.47`},child:[]}]})(e)}function be(e){return l({tag:`svg`,attr:{viewBox:`0 0 512 512`},child:[{tag:`path`,attr:{fill:`none`,strokeLinecap:`round`,strokeLinejoin:`round`,strokeWidth:`32`,d:`M344 144c-3.92 52.87-44 96-88 96s-84.15-43.12-88-96c-4-55 35-96 88-96s92 42 88 96`},child:[]},{tag:`path`,attr:{fill:`none`,strokeMiterlimit:`10`,strokeWidth:`32`,d:`M256 304c-87 0-175.3 48-191.64 138.6C62.39 453.52 68.57 464 80 464h352c11.44 0 17.62-10.48 15.65-21.4C431.3 352 343 304 256 304z`},child:[]}]})(e)}function xe(e){return l({tag:`svg`,attr:{viewBox:`0 0 512 512`},child:[{tag:`path`,attr:{fill:`none`,strokeLinecap:`round`,strokeLinejoin:`round`,strokeWidth:`32`,d:`M427.68 351.43C402 320 383.87 304 383.87 217.35 383.87 138 343.35 109.73 310 96c-4.43-1.82-8.6-6-9.95-10.55C294.2 65.54 277.8 48 256 48s-38.21 17.55-44 37.47c-1.35 4.6-5.52 8.71-9.95 10.53-33.39 13.75-73.87 41.92-73.87 121.35C128.13 304 110 320 84.32 351.43 73.68 364.45 83 384 101.61 384h308.88c18.51 0 27.77-19.61 17.19-32.57M320 384v16a64 64 0 0 1-128 0v-16`},child:[]}]})(e)}function Se(e){return l({tag:`svg`,attr:{viewBox:`0 0 512 512`},child:[{tag:`path`,attr:{fill:`none`,strokeLinecap:`round`,strokeLinejoin:`round`,strokeWidth:`32`,d:`M304 336v40a40 40 0 0 1-40 40H104a40 40 0 0 1-40-40V136a40 40 0 0 1 40-40h152c22.09 0 48 17.91 48 40v40m64 160 80-80-80-80m-192 80h256`},child:[]}]})(e)}function Ce(e){return l({tag:`svg`,attr:{viewBox:`0 0 512 512`},child:[{tag:`path`,attr:{fill:`none`,strokeLinecap:`round`,strokeLinejoin:`round`,strokeWidth:`32`,d:`M368 368 144 144m224 0L144 368`},child:[]}]})(e)}function we(e){return l({tag:`svg`,attr:{fill:`none`,viewBox:`0 0 24 24`,strokeWidth:`2`,stroke:`currentColor`,"aria-hidden":`true`},child:[{tag:`path`,attr:{strokeLinecap:`round`,strokeLinejoin:`round`,d:`M19 9l-7 7-7-7`},child:[]}]})(e)}var J=s(),Te=e=>{if(!e)return`A`;let t=e.trim().split(` `).filter(Boolean);return t.length>1?`${t[0][0]}${t[t.length-1][0]}`.toUpperCase():t[0].slice(0,2).toUpperCase()},Ee=e=>e.split(`-`).map(e=>e.charAt(0).toUpperCase()+e.slice(1)).join(` `),De=e=>{if(!e)return``;try{return new Date(e).toLocaleDateString(`en-IN`,{day:`2-digit`,month:`short`,year:`numeric`})}catch{return``}},Y=({isSidebarOpen:e=!0,onToggleSidebar:o,isMobileSidebarOpen:s=!1,onToggleMobileSidebar:c})=>{let l=oe(),{portalName:u,warehouseName:f,warehouseCode:p,isWarehousePortal:m}=fe(),h=A(),{primaryRole:g,roles:_}=h,v=a(),y=V(v,`/SettingsManagement`,h),x=V(v,`/notifications`,h),S=V(v,`/inventory/products`,h),C=V(v,`/RoleManagement/addmember`,h),te=V(v,`/UserManagement`,h),E=V(v,`/orders`,h),D=(0,q.useMemo)(()=>{if(g&&_.length>0){let e=_.find(e=>e.slug===g);if(e?.name)return e.name}return g?Ee(g):u||`Administrator`},[g,_,u]),[k,j]=(0,q.useState)(null),[M,N]=(0,q.useState)(!1),[P,I]=(0,q.useState)(!0),[L,R]=(0,q.useState)(``),[ce,z]=(0,q.useState)(!1),[B,le]=(0,q.useState)(!1),[H,U]=(0,q.useState)({products:[],admins:[],users:[],orders:[],total_results:0}),de=(0,q.useRef)(null),G=(0,q.useRef)(null),K=(0,q.useRef)(0);(0,q.useEffect)(()=>{pe()},[]);let pe=async()=>{try{I(!0);let e=(await ie.me()).data?.data?.admin;e&&(j(e),i(e))}catch(e){console.error(`Failed to fetch admin profile:`,e);let t=n();if(t)try{j(JSON.parse(t))}catch(e){console.error(`Invalid stored admin data:`,e)}}finally{I(!1)}};(0,q.useEffect)(()=>{let e=e=>{let t=e.target;de.current&&!de.current.contains(t)&&N(!1),G.current&&!G.current.contains(t)&&z(!1)};return document.addEventListener(`mousedown`,e),()=>{document.removeEventListener(`mousedown`,e)}},[]);let me=e=>{if(e.image)return e.image;if(e.product_image)return e.product_image;if(e.thumbnail)return e.thumbnail;if(Array.isArray(e.images)&&e.images.length>0){let t=e.images[0];return typeof t==`string`?t:t?.image||t?.url||null}return null},he=e=>e&&(e.profile_picture||e.profile_image)||null,ge=(0,q.useCallback)(async e=>{let t=e.trim();if(!t){z(!1),U({products:[],admins:[],users:[],orders:[],total_results:0});return}if(!S&&!C&&!te&&!E)return;let n=++K.current;try{le(!0),z(!0);let e=await ve.globalSearch({search:t});if(n!==K.current)return;let r=e.data?.data,i=S&&r?.products||[],a=C&&r?.admins||[],o=te&&r?.users||[],s=E&&r?.orders||[];U({products:i,admins:a,users:o,orders:s,total_results:i.length+a.length+o.length+s.length})}catch(e){console.error(`Global search failed:`,e),U({products:[],admins:[],users:[],orders:[],total_results:0})}finally{n===K.current&&le(!1)}},[S,C,te,E]);(0,q.useEffect)(()=>{let e=L.trim();if(!e){z(!1),U({products:[],admins:[],users:[],orders:[],total_results:0});return}let t=setTimeout(()=>{ge(e)},350);return()=>clearTimeout(t)},[L,ge]);let _e=()=>{K.current+=1,R(``),z(!1),U({products:[],admins:[],users:[],orders:[],total_results:0})},Y=(e,t)=>{if(R(``),z(!1),e===`product`){l(`/inventory/products`,{state:{product:t,_ts:Date.now()}});return}if(e===`admin`){l(`/RoleManagement/addmember`,{state:{admin:t,_ts:Date.now()}});return}if(e===`user`){l(`/UserManagement`,{state:{user:t,_ts:Date.now()}});return}if(e===`order`){let e=t;l(`/orders`,{state:{order:e,orderId:e.id,orderReference:e.master_order_id,openView:!0,_ts:Date.now()}})}},X=async()=>{try{let e=t();try{await ie.logout()}catch(e){console.error(`Logout API failed:`,e)}r(),N(!1),R(``),z(!1),U({products:[],admins:[],users:[],orders:[],total_results:0}),window.location.href=e}catch(e){console.error(`Logout failed:`,e),r(),window.location.href=t()}},Oe=()=>{N(e=>!e)},Z=H.products.length>0||H.admins.length>0||H.users.length>0||H.orders.length>0,Q=H.products.length+H.admins.length+H.users.length+H.orders.length;return(0,J.jsxs)(`header`,{className:`
        fixed top-0 right-0 z-[9999]
        flex h-[64px] w-full items-center justify-between
        border-b border-black/[0.06]
        bg-white/95 px-3
        shadow-[0_2px_12px_rgba(0,0,0,0.04)]
        backdrop-blur-xl
        transition-all duration-300
        sm:px-4 md:px-5
        ${e?`md:left-[260px] md:w-[calc(100%-260px)]`:`md:left-[76px] md:w-[calc(100%-76px)]`}
      `,children:[(0,J.jsxs)(`div`,{className:`flex shrink-0 items-center`,children:[(0,J.jsx)(`button`,{type:`button`,onClick:o,className:`
            hidden h-9 w-9 items-center justify-center
            rounded-lg text-gray-500 transition-all
            duration-200 hover:bg-gray-100 hover:text-gray-900
            md:flex
          `,"aria-label":e?`Collapse sidebar`:`Expand sidebar`,children:e?(0,J.jsx)(ee,{size:20}):(0,J.jsx)(ue,{size:20})}),(0,J.jsx)(`button`,{type:`button`,onClick:c,className:`
            flex h-9 w-9 items-center justify-center
            rounded-lg text-gray-500 transition-all
            hover:bg-gray-100 hover:text-gray-900 md:hidden
          `,"aria-label":s?`Close menu`:`Open menu`,children:s?(0,J.jsx)(ee,{size:20}):(0,J.jsx)(ue,{size:20})})]}),(0,J.jsxs)(`div`,{ref:G,className:`relative mx-2 min-w-0 max-w-[620px] flex-1 sm:mx-3 md:mx-6`,children:[(0,J.jsxs)(`div`,{className:`group relative`,children:[(0,J.jsx)(`div`,{className:`
              absolute left-3.5 top-1/2 z-10
              -translate-y-1/2 text-gray-400
              transition-colors group-focus-within:text-primary
            `,children:(0,J.jsx)(ne,{size:16})}),(0,J.jsx)(`input`,{type:`text`,value:L,onChange:e=>R(e.target.value),onFocus:()=>{L.trim()&&z(!0)},placeholder:`Search products, users, admins, orders...`,autoComplete:`off`,className:`
              h-[40px] w-full rounded-xl
              border border-gray-200 bg-gray-50/80
              pl-10 pr-16 text-[13px] text-gray-800
              outline-none transition-all duration-200
              placeholder:text-gray-400 hover:border-gray-300
              focus:border-primary/40 focus:bg-white
              focus:ring-4 focus:ring-primary/10
            `}),!L&&(0,J.jsxs)(`div`,{className:`
                absolute right-2.5 top-1/2 hidden
                -translate-y-1/2 items-center gap-1
                rounded-md border border-gray-200 bg-white
                px-1.5 py-0.5 text-[9px] font-medium
                text-gray-400 shadow-sm sm:flex
              `,children:[(0,J.jsx)(b,{size:9}),(0,J.jsx)(`span`,{children:`K`})]}),B&&(0,J.jsx)(se,{className:`absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-primary`,size:16}),!B&&L&&(0,J.jsx)(`button`,{type:`button`,onClick:_e,className:`
                absolute right-2.5 top-1/2
                flex h-6 w-6 -translate-y-1/2
                items-center justify-center rounded-md
                text-gray-400 transition
                hover:bg-gray-100 hover:text-gray-700
              `,"aria-label":`Clear search`,children:(0,J.jsx)(Ce,{size:16})})]}),ce&&(0,J.jsxs)(`div`,{className:`
              absolute left-0 right-0 top-[48px] z-[10000]
              overflow-hidden rounded-xl border border-gray-200
              bg-white shadow-[0_16px_45px_rgba(0,0,0,0.12)]
            `,children:[B&&!Z&&(0,J.jsxs)(`div`,{className:`px-5 py-7 text-center`,children:[(0,J.jsx)(`div`,{className:`
                    mx-auto mb-2.5 flex h-10 w-10
                    items-center justify-center rounded-lg
                    bg-primary/10 text-primary
                  `,children:(0,J.jsx)(se,{size:18,className:`animate-spin`})}),(0,J.jsx)(`p`,{className:`text-[13px] font-semibold text-gray-800`,children:`Searching...`}),(0,J.jsx)(`p`,{className:`mt-0.5 text-[11px] text-gray-400`,children:`Looking across products, users, admins and orders`})]}),!B&&L.trim()&&!Z&&(0,J.jsxs)(`div`,{className:`px-5 py-8 text-center`,children:[(0,J.jsx)(`div`,{className:`
                    mx-auto mb-2.5 flex h-11 w-11
                    items-center justify-center rounded-xl
                    bg-gray-100 text-gray-400
                  `,children:(0,J.jsx)(ne,{size:19})}),(0,J.jsx)(`p`,{className:`text-[13px] font-semibold text-gray-800`,children:`No results found`}),(0,J.jsx)(`p`,{className:`mt-0.5 text-[11px] text-gray-400`,children:`Try a different name, email, order id or product`})]}),Z&&(0,J.jsxs)(`div`,{className:`max-h-[72vh] overflow-y-auto`,children:[(0,J.jsxs)(`div`,{className:`
                    sticky top-0 z-10 flex items-center
                    justify-between gap-3 border-b border-gray-100
                    bg-white/95 px-3.5 py-2.5 backdrop-blur
                  `,children:[(0,J.jsxs)(`div`,{children:[(0,J.jsx)(`p`,{className:`text-[12.5px] font-bold text-gray-900`,children:`Search Results`}),(0,J.jsxs)(`p`,{className:`mt-0.5 text-[10px] text-gray-400`,children:[Q,` matching result`,Q===1?``:`s`]})]}),(0,J.jsx)(`div`,{className:`
                      max-w-[45%] truncate rounded-md
                      bg-primary/10 px-2 py-1
                      text-[9.5px] font-semibold text-primary
                    `,children:L.trim()})]}),H.products.length>0&&(0,J.jsxs)(`section`,{className:`border-b border-gray-100 py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center justify-between px-3.5 py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,J.jsx)(`div`,{className:`flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-blue-600`,children:(0,J.jsx)(F,{size:12})}),(0,J.jsx)(`p`,{className:`text-[10px] font-bold uppercase tracking-wide text-gray-700`,children:`Products`})]}),(0,J.jsx)(`span`,{className:`rounded-full bg-gray-100 px-1.5 py-0.5 text-[8.5px] font-semibold text-gray-500`,children:H.products.length})]}),(0,J.jsx)(`div`,{className:`space-y-0.5`,children:H.products.map(e=>{let t=me(e),n=e.name||e.title||`Unnamed Product`;return(0,J.jsxs)(`button`,{type:`button`,onClick:()=>Y(`product`,e),className:`
                              group flex w-full items-center gap-2.5
                              px-3.5 py-2 text-left transition-all
                              hover:bg-gray-50
                            `,children:[(0,J.jsx)(`div`,{className:`relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-gray-50`,children:t?(0,J.jsx)(`img`,{src:t,alt:n,className:`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105`,onError:e=>{e.currentTarget.style.display=`none`}}):(0,J.jsx)(`div`,{className:`flex h-full w-full items-center justify-center text-gray-400`,children:(0,J.jsx)(F,{size:15})})}),(0,J.jsxs)(`div`,{className:`min-w-0 flex-1`,children:[(0,J.jsx)(`p`,{className:`truncate text-[12.5px] font-semibold text-gray-800 group-hover:text-primary`,children:n}),e.slug&&(0,J.jsx)(`p`,{className:`mt-0.5 truncate text-[9.5px] text-gray-400`,children:e.slug})]}),(0,J.jsx)(`div`,{className:`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-300 transition-all group-hover:bg-primary/10 group-hover:text-primary`,children:(0,J.jsx)(W,{size:13})})]},`product-${e.id}`)})})]}),H.orders.length>0&&(0,J.jsxs)(`section`,{className:`border-b border-gray-100 py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center justify-between px-3.5 py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,J.jsx)(`div`,{className:`flex h-6 w-6 items-center justify-center rounded-md bg-amber-50 text-amber-600`,children:(0,J.jsx)(d,{size:12})}),(0,J.jsx)(`p`,{className:`text-[10px] font-bold uppercase tracking-wide text-gray-700`,children:`Orders`})]}),(0,J.jsx)(`span`,{className:`rounded-full bg-gray-100 px-1.5 py-0.5 text-[8.5px] font-semibold text-gray-500`,children:H.orders.length})]}),(0,J.jsx)(`div`,{className:`space-y-0.5`,children:H.orders.map(e=>(0,J.jsxs)(`button`,{type:`button`,onClick:()=>Y(`order`,e),className:`
                            group flex w-full items-start gap-2.5
                            px-3.5 py-2.5 text-left transition-all
                            hover:bg-gray-50
                          `,children:[(0,J.jsx)(`div`,{className:`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-sm`,children:(0,J.jsx)(d,{size:15})}),(0,J.jsxs)(`div`,{className:`min-w-0 flex-1`,children:[(0,J.jsx)(`p`,{className:`truncate text-[12.5px] font-semibold text-gray-800 group-hover:text-primary`,children:e.master_order_id}),e.email&&(0,J.jsxs)(`div`,{className:`mt-1 flex items-center gap-1`,children:[(0,J.jsx)(ae,{size:10,className:`shrink-0 text-gray-400`}),(0,J.jsx)(`p`,{className:`truncate text-[10px] text-gray-400`,children:e.email})]}),(0,J.jsxs)(`div`,{className:`mt-1 flex flex-wrap items-center gap-1.5`,children:[e.tracking_number&&(0,J.jsxs)(`span`,{className:`inline-flex items-center gap-0.5 rounded bg-gray-100 px-1.5 py-0.5 text-[7.5px] font-medium text-gray-500`,children:[(0,J.jsx)(re,{size:7}),e.tracking_number]}),e.phone&&(0,J.jsx)(`span`,{className:`rounded bg-gray-100 px-1.5 py-0.5 text-[7.5px] font-medium text-gray-500`,children:e.phone}),e.created_at&&(0,J.jsx)(`span`,{className:`text-[7.5px] font-medium text-gray-400`,children:De(e.created_at)})]})]}),(0,J.jsx)(`div`,{className:`mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-300 transition-all group-hover:bg-primary/10 group-hover:text-primary`,children:(0,J.jsx)(W,{size:13})})]},`order-${e.id}`))})]}),H.admins.length>0&&(0,J.jsxs)(`section`,{className:`border-b border-gray-100 py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center justify-between px-3.5 py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,J.jsx)(`div`,{className:`flex h-6 w-6 items-center justify-center rounded-md bg-violet-50 text-violet-600`,children:(0,J.jsx)(w,{size:12})}),(0,J.jsx)(`p`,{className:`text-[10px] font-bold uppercase tracking-wide text-gray-700`,children:`Admins`})]}),(0,J.jsx)(`span`,{className:`rounded-full bg-gray-100 px-1.5 py-0.5 text-[8.5px] font-semibold text-gray-500`,children:H.admins.length})]}),(0,J.jsx)(`div`,{className:`space-y-0.5`,children:H.admins.map(e=>{let t=he(e),n=e.roles||[],r=n.reduce((e,t)=>e+(t.permissions?.length||0),0);return(0,J.jsxs)(`button`,{type:`button`,onClick:()=>Y(`admin`,e),className:`
                              group flex w-full items-start gap-2.5
                              px-3.5 py-2.5 text-left transition-all
                              hover:bg-gray-50
                            `,children:[(0,J.jsx)(`div`,{className:`h-9 w-9 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-violet-500 to-primary shadow-sm ring-2 ring-white`,children:t?(0,J.jsx)(`img`,{src:t,alt:e.name,className:`h-full w-full object-cover`}):(0,J.jsx)(`div`,{className:`flex h-full w-full items-center justify-center text-[10px] font-bold text-white`,children:Te(e.name)})}),(0,J.jsxs)(`div`,{className:`min-w-0 flex-1`,children:[(0,J.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,J.jsx)(`p`,{className:`truncate text-[12.5px] font-semibold text-gray-800 group-hover:text-primary`,children:e.name}),(0,J.jsx)(`span`,{className:`shrink-0 rounded bg-violet-50 px-1 py-0.5 text-[7.5px] font-bold uppercase tracking-wide text-violet-600`,children:`Admin`})]}),(0,J.jsxs)(`div`,{className:`mt-1 flex items-center gap-1`,children:[(0,J.jsx)(ae,{size:10,className:`shrink-0 text-gray-400`}),(0,J.jsx)(`p`,{className:`truncate text-[10px] text-gray-400`,children:e.email})]}),n.length>0&&(0,J.jsxs)(`div`,{className:`mt-1 flex flex-wrap gap-1`,children:[n.slice(0,3).map(e=>(0,J.jsx)(`span`,{className:`rounded bg-gray-100 px-1.5 py-0.5 text-[7.5px] font-medium text-gray-500`,children:e.name},e.id)),n.length>3&&(0,J.jsxs)(`span`,{className:`px-0.5 text-[7.5px] font-medium text-gray-400`,children:[`+`,n.length-3,` more`]})]}),r>0&&(0,J.jsxs)(`p`,{className:`mt-1 text-[8.5px] font-medium text-gray-400`,children:[r,` permission`,r===1?``:`s`]})]}),(0,J.jsx)(`div`,{className:`mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-300 transition-all group-hover:bg-primary/10 group-hover:text-primary`,children:(0,J.jsx)(W,{size:13})})]},`admin-${e.id}`)})})]}),H.users.length>0&&(0,J.jsxs)(`section`,{className:`py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center justify-between px-3.5 py-1.5`,children:[(0,J.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,J.jsx)(`div`,{className:`flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-600`,children:(0,J.jsx)(T,{size:12})}),(0,J.jsx)(`p`,{className:`text-[10px] font-bold uppercase tracking-wide text-gray-700`,children:`Users`})]}),(0,J.jsx)(`span`,{className:`rounded-full bg-gray-100 px-1.5 py-0.5 text-[8.5px] font-semibold text-gray-500`,children:H.users.length})]}),(0,J.jsx)(`div`,{className:`space-y-0.5`,children:H.users.map(e=>{let t=he(e);return(0,J.jsxs)(`button`,{type:`button`,onClick:()=>Y(`user`,e),className:`
                              group flex w-full items-start gap-2.5
                              px-3.5 py-2.5 text-left transition-all
                              hover:bg-gray-50
                            `,children:[(0,J.jsx)(`div`,{className:`h-9 w-9 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600`,children:t?(0,J.jsx)(`img`,{src:t,alt:e.name,className:`h-full w-full object-cover`}):(0,J.jsx)(`div`,{className:`flex h-full w-full items-center justify-center text-[10px] font-bold text-white`,children:Te(e.name)})}),(0,J.jsxs)(`div`,{className:`min-w-0 flex-1`,children:[(0,J.jsx)(`p`,{className:`truncate text-[12.5px] font-semibold text-gray-800 group-hover:text-primary`,children:e.name}),(0,J.jsxs)(`div`,{className:`mt-1 flex items-center gap-1`,children:[(0,J.jsx)(ae,{size:10,className:`shrink-0 text-gray-400`}),(0,J.jsx)(`p`,{className:`truncate text-[10px] text-gray-400`,children:e.email})]})]}),(0,J.jsx)(`div`,{className:`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-300 transition-all group-hover:bg-primary/10 group-hover:text-primary`,children:(0,J.jsx)(W,{size:13})})]},`user-${e.id}`)})})]}),(0,J.jsx)(`div`,{className:`border-t border-gray-100 bg-gray-50/70 px-3.5 py-2`,children:(0,J.jsx)(`p`,{className:`text-center text-[8.5px] text-gray-400`,children:`Click any result to open its details`})})]})]})]}),(0,J.jsxs)(`div`,{className:`flex shrink-0 items-center gap-0.5 sm:gap-1`,children:[x&&(0,J.jsx)(O,{to:`/notifications`,children:(0,J.jsxs)(`button`,{type:`button`,className:`
              relative flex h-9 w-9 items-center
              justify-center rounded-lg text-gray-500
              transition-all hover:bg-gray-100 hover:text-gray-900
            `,"aria-label":`Notifications`,children:[(0,J.jsx)(xe,{size:19}),(0,J.jsx)(`span`,{className:`
                absolute right-[8px] top-[7px]
                h-1.5 w-1.5 rounded-full
                bg-red-500 ring-2 ring-white
              `})]})}),y&&(0,J.jsx)(O,{to:`/SettingsManagement`,className:`hidden md:block`,children:(0,J.jsx)(`button`,{type:`button`,className:`
                flex h-9 w-9 items-center justify-center
                rounded-lg text-gray-500 transition-all
                hover:bg-gray-100 hover:text-gray-900
              `,"aria-label":`Settings`,children:(0,J.jsx)(ye,{size:18})})}),y&&(0,J.jsx)(`div`,{className:`
              mx-1 hidden h-6 w-px
              bg-gray-200 md:block
            `}),(0,J.jsxs)(`div`,{ref:de,className:`relative`,children:[(0,J.jsxs)(`button`,{type:`button`,onClick:Oe,className:`
              group flex items-center gap-1.5
              rounded-lg px-1 py-1 transition-all
              hover:bg-gray-100 focus:outline-none
            `,"aria-label":`Profile menu`,children:[(0,J.jsx)(`div`,{className:`
                relative h-8 w-8 shrink-0 overflow-hidden
                rounded-full bg-gradient-to-br
                from-primary to-primary/70
                ring-2 ring-primary/10
                transition-all group-hover:ring-primary/25
              `,children:P?(0,J.jsx)(`div`,{className:`flex h-full w-full items-center justify-center`,children:(0,J.jsx)(se,{size:13,className:`animate-spin text-white`})}):k?.profile_image?(0,J.jsx)(`img`,{src:k.profile_image,alt:k.name,className:`h-full w-full object-cover`}):(0,J.jsx)(`div`,{className:`flex h-full w-full items-center justify-center text-[10px] font-bold text-white`,children:Te(k?.name)})}),(0,J.jsxs)(`div`,{className:`hidden min-w-0 max-w-[140px] text-left sm:block md:max-w-[170px]`,children:[(0,J.jsx)(`p`,{className:`truncate text-[11.5px] font-bold leading-4 text-gray-800`,children:P?`Loading...`:k?.name||`Administrator`}),(0,J.jsx)(`p`,{className:`hidden truncate text-[9px] leading-3 text-gray-400 lg:block`,title:D,children:D})]}),(0,J.jsx)(we,{className:`
                shrink-0 text-[14px] text-gray-400
                transition-transform duration-200
                ${M?`rotate-180`:``}
              `})]}),M&&(0,J.jsxs)(`div`,{className:`
                absolute right-0 top-[46px] z-[10001]
                w-[300px] max-w-[calc(100vw-20px)]
                overflow-hidden rounded-xl border
                border-gray-200 bg-white
                shadow-[0_16px_50px_rgba(0,0,0,0.14)]
              `,children:[(0,J.jsx)(`div`,{className:`
                  bg-gradient-to-br from-primary/[0.08]
                  via-white to-gray-50 px-3.5 py-3.5
                `,children:(0,J.jsxs)(`div`,{className:`flex items-center gap-2.5`,children:[(0,J.jsx)(`div`,{className:`
                      h-11 w-11 shrink-0 overflow-hidden
                      rounded-xl bg-gradient-to-br
                      from-primary to-primary/70
                      ring-2 ring-primary/10
                    `,children:k?.profile_image?(0,J.jsx)(`img`,{src:k.profile_image,alt:k.name,className:`h-full w-full object-cover`}):(0,J.jsx)(`div`,{className:`flex h-full w-full items-center justify-center text-[13px] font-bold text-white`,children:Te(k?.name)})}),(0,J.jsxs)(`div`,{className:`min-w-0 flex-1`,children:[(0,J.jsx)(`p`,{className:`truncate text-[13px] font-bold text-gray-900`,children:k?.name||`Administrator`}),(0,J.jsx)(`p`,{className:`mt-0.5 truncate text-[10px] text-gray-400`,children:k?.email||`admin@example.com`}),(0,J.jsxs)(`div`,{className:`mt-1 flex flex-wrap items-center gap-1`,children:[(0,J.jsxs)(`span`,{className:`
                          inline-flex items-center gap-1
                          rounded bg-primary/10 px-1.5 py-0.5
                          text-[8.5px] font-bold uppercase
                          tracking-wide text-primary
                        `,children:[(0,J.jsx)(w,{size:8}),D]}),m&&f&&(0,J.jsxs)(`span`,{className:`
                            inline-flex items-center gap-1
                            truncate rounded bg-emerald-50
                            px-1.5 py-0.5 text-[8.5px]
                            font-semibold text-emerald-700
                          `,title:`${f}${p?` (${p})`:``}`,children:[f,p&&` (${p})`]})]})]})]})}),Array.isArray(k?.roles)&&k.roles.length>0&&(0,J.jsxs)(`div`,{className:`border-t border-gray-100 px-3.5 py-2.5`,children:[(0,J.jsxs)(`div`,{className:`mb-2 flex items-center gap-2`,children:[(0,J.jsx)(`div`,{className:`flex h-6 w-6 items-center justify-center rounded-md bg-violet-50 text-violet-600`,children:(0,J.jsx)(w,{size:11})}),(0,J.jsxs)(`div`,{children:[(0,J.jsx)(`p`,{className:`text-[10px] font-bold text-gray-800`,children:`Roles & Permissions`}),(0,J.jsx)(`p`,{className:`text-[8.5px] text-gray-400`,children:`Access assigned to this admin`})]})]}),(0,J.jsx)(`div`,{className:`space-y-1.5`,children:k.roles.map((e,t)=>(0,J.jsxs)(`div`,{className:`
                              rounded-lg border border-gray-100
                              bg-gray-50 px-2.5 py-2
                            `,children:[(0,J.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[(0,J.jsx)(`p`,{className:`truncate text-[11px] font-semibold text-gray-800`,children:e.name}),e.slug&&(0,J.jsx)(`span`,{className:`shrink-0 text-[7.5px] text-gray-400`,children:e.slug})]}),e.description&&(0,J.jsx)(`p`,{className:`mt-0.5 line-clamp-2 text-[8.5px] leading-3.5 text-gray-400`,children:e.description}),Array.isArray(e.permissions)&&e.permissions.length>0&&(0,J.jsxs)(`div`,{className:`mt-1.5 flex flex-wrap gap-1`,children:[e.permissions.slice(0,5).map(e=>(0,J.jsx)(`span`,{className:`
                                          rounded bg-white px-1.5 py-0.5
                                          text-[7.5px] font-medium
                                          text-gray-500 ring-1 ring-gray-200
                                        `,children:e.name},e.id)),e.permissions.length>5&&(0,J.jsxs)(`span`,{className:`
                                        rounded bg-primary/10
                                        px-1.5 py-0.5 text-[7.5px]
                                        font-semibold text-primary
                                      `,children:[`+`,e.permissions.length-5,` more`]})]})]},e.id??t))})]}),(0,J.jsxs)(`div`,{className:`border-t border-gray-100 p-1.5`,children:[(0,J.jsx)(O,{to:`/UpdateProfile`,children:(0,J.jsxs)(`button`,{type:`button`,onClick:()=>N(!1),className:`
                      flex w-full items-center gap-2.5
                      rounded-lg px-2.5 py-2 text-left
                      text-[12.5px] text-gray-700
                      transition hover:bg-gray-50 hover:text-gray-900
                    `,children:[(0,J.jsx)(`span`,{className:`
                        flex h-7 w-7 items-center justify-center
                        rounded-md bg-gray-100 text-gray-500
                      `,children:(0,J.jsx)(be,{size:14})}),(0,J.jsx)(`span`,{className:`flex-1`,children:`My Profile`}),(0,J.jsx)(W,{size:13,className:`text-gray-300`})]})}),y&&(0,J.jsx)(O,{to:`/SettingsManagement`,children:(0,J.jsxs)(`button`,{type:`button`,onClick:()=>N(!1),className:`
                        flex w-full items-center gap-2.5
                        rounded-lg px-2.5 py-2 text-left
                        text-[12.5px] text-gray-700
                        transition hover:bg-gray-50 hover:text-gray-900
                      `,children:[(0,J.jsx)(`span`,{className:`
                          flex h-7 w-7 items-center justify-center
                          rounded-md bg-gray-100 text-gray-500
                        `,children:(0,J.jsx)(ye,{size:14})}),(0,J.jsx)(`span`,{className:`flex-1`,children:`Settings`}),(0,J.jsx)(W,{size:13,className:`text-gray-300`})]})}),(0,J.jsx)(`div`,{className:`my-1 border-t border-gray-100`}),(0,J.jsxs)(`button`,{type:`button`,onClick:()=>{N(!1),X()},className:`
                    flex w-full items-center gap-2.5
                    rounded-lg px-2.5 py-2 text-left
                    text-[12.5px] text-red-500
                    transition hover:bg-red-50
                  `,children:[(0,J.jsx)(`span`,{className:`
                      flex h-7 w-7 items-center justify-center
                      rounded-md bg-red-50
                    `,children:(0,J.jsx)(Se,{size:14})}),(0,J.jsx)(`span`,{className:`flex-1`,children:`Logout`})]})]})]})]})]})]})},X=`https://www.markupdesigns.net/indikonnect/storage/logos/MmVFOudCiVU3Y8C0sf2gEEXna5jSKroCDj8xYMo0.png`,Oe={dashboard:z,home:z,space_dashboard:z,shopping_cart:x,shopping_bag:x,storefront:x,store:x,inventory:F,inventory_2:F,package:F,products:F,product:F,warehouse:U,warehouse_2:U,local_shipping:C,truck:C,delivery_dining:C,payments:v,paid:v,account_balance_wallet:u,account_balance:u,credit_card:u,receipt:S,receipt_long:S,description:S,article:S,assignment:f,assignment_turned_in:f,bar_chart:ce,bar_chart_4_bars:ce,analytics:ce,monitoring:_,trending_up:_,query_stats:_,language:E,public:E,web:E,quiz:h,help:h,help_outline:h,faq:h,notifications:P,notification_important:P,settings:G,manage_accounts:G,tune:G,group:g,groups:g,people:g,people_alt:g,person:T,person_outline:T,account_circle:T,shield:w,security:w,verified_user:w,layers:c,category:c,location_on:R,place:R,image:m,photo:m,collections:m,chat:N,message:N,forum:N,computer:D,desktop_windows:D,monitor:D,business:k,business_center:k,sell:y,local_offer:y,database:M,storage:M,inventory_management:U},Z=({name:e,className:t})=>{let n=Oe[(e??``).trim().toLowerCase().replace(/[\s-]+/g,`_`)]??p;return(0,J.jsx)(n,{"aria-hidden":`true`,className:t})},Q=[{key:`overview`,label:`Overview`,match:[`dashboard`,`home`,`overview`]},{key:`operations`,label:`Operations`,match:[`inbound`,`outbound`,`order`,`grn`,`receiving`,`dispatch`,`shipment`,`pick`,`pack`,`putaway`,`transfer`,`return`,`asn`,`dock`,`gate`]},{key:`finance`,label:`Order finance`,match:[`finance`,`fiance`,`billing`,`invoice`,`payment`,`payout`,`account`,`ledger`,`expense`,`revenue`,`tax`,`gst`,`financial`,`credit`,`refund`,`buyback`,`cooloff`]},{key:`admin`,label:`Administration`,match:[`user`,`role`,`permission`,`setting`,`config`,`master`,`vendor`,`customer`,`audit`,`profile`,`correction`]},{key:`inventory`,label:`Inventory`,match:[`inventory`,`stock`,`product`,`item`,`sku`,`catalog`,`location`,`bin`,`warehouse`]},{key:`sales`,label:`Sales`,match:[`sales`]},{key:`reports`,label:`Report`,match:[`report`,`reports`]},{key:`content`,label:`Content`,match:[`blog`,`cms`,`content`,`faq`,`reels`,`testimonial`,`landing`,`header`,`footer`,`notification`]}],ke={key:`general`,label:`General`},Ae=[`/UpdateProfile`,`/ChangePassword`,`/SettingsManagement`],je=e=>JSON.stringify(e.map(e=>({path:e?.path??``,label:e?.label??``,icon:e?.icon??``,group:e?.group??``,children:Array.isArray(e?.children)?je(e.children):``}))),Me=e=>{if(e?.group&&typeof e.group==`string`){let t=e.group.trim().toLowerCase().replace(/[\s-]+/g,`_`);return{order_finance:`finance`,finance:`finance`,administration:`admin`,admin:`admin`,operations:`operations`,inventory:`inventory`,sales:`sales`,report:`reports`,reports:`reports`,overview:`overview`,content:`content`}[t]??t}let t=`${e?.path??``} ${e?.label??``}`.toLowerCase(),n=Q.find(e=>e.key===`finance`);if(n?.match.some(e=>t.includes(e)))return n.key;let r=Q.find(e=>e.key!==`finance`&&e.match.some(e=>t.includes(e)));return r?r.key:ke.key},Ne=e=>{let t=new Map;e.forEach(e=>{let n=Me(e);t.has(n)||t.set(n,[]),t.get(n).push(e)});let n=[];return Q.forEach(e=>{let r=t.get(e.key);r?.length&&(n.push({key:e.key,label:e.label,items:r}),t.delete(e.key))}),t.forEach((e,t)=>{let r=t===ke.key?ke.label:t.charAt(0).toUpperCase()+t.slice(1);n.push({key:t,label:r,items:e})}),n},$=({className:e=``})=>(0,J.jsx)(`div`,{className:`
      animate-pulse
      rounded-md
      bg-[#E8EFF8]
      ${e}
    `}),Pe=({isMobile:e,showLabels:t,navRef:n,warehouseName:r,logoUrl:i})=>{let a=t?5:7;return(0,J.jsxs)(`div`,{className:`relative flex min-h-0 flex-1 flex-col`,"aria-busy":`true`,"aria-label":`Loading sidebar`,children:[(0,J.jsxs)(`div`,{className:`
          mb-4
          flex
          flex-shrink-0
          items-center
          gap-3
          ${t?`px-1`:`justify-center`}
        `,children:[(0,J.jsx)(`div`,{className:`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-[var(--portal-primary)]/10 bg-white p-1.5`,children:(0,J.jsx)(`img`,{src:i,alt:`Logo`,className:`h-full w-full object-contain`,onError:e=>{e.target.src=X}})}),t&&(0,J.jsxs)(`div`,{className:`min-w-0 flex-1 space-y-2`,children:[(0,J.jsx)($,{className:`h-3.5 w-28`}),(0,J.jsx)($,{className:`h-2.5 w-20`})]})]}),t&&(0,J.jsx)(`div`,{className:`mb-4 flex-shrink-0`,children:(0,J.jsxs)(`div`,{className:`flex items-center gap-2.5 rounded-lg border border-[var(--portal-primary)]/10 bg-[var(--portal-soft)] px-2.5 py-2`,children:[(0,J.jsx)($,{className:`h-7 w-7 flex-shrink-0 rounded-md`}),(0,J.jsx)(`div`,{className:`min-w-0 flex-1 space-y-1.5`,children:r?(0,J.jsxs)(J.Fragment,{children:[(0,J.jsx)(`p`,{className:`truncate text-[11.5px] font-semibold text-[var(--portal-dark)]`,children:r}),(0,J.jsx)($,{className:`h-2 w-16`})]}):(0,J.jsxs)(J.Fragment,{children:[(0,J.jsx)($,{className:`h-2.5 w-24`}),(0,J.jsx)($,{className:`h-2 w-14`})]})})]})}),!t&&(0,J.jsx)(`div`,{className:`relative mb-3 h-px w-full flex-shrink-0 bg-[var(--portal-primary)]/10`}),(0,J.jsxs)(`div`,{ref:n,className:`
          relative
          min-h-0
          flex-1
          overflow-y-auto
          overflow-x-hidden
          overscroll-contain
          px-0.5
          py-1
          ${e?`pb-8`:``}
          [&::-webkit-scrollbar]:w-1.5
          [&::-webkit-scrollbar-thumb]:rounded-full
          [&::-webkit-scrollbar-thumb]:bg-[var(--portal-primary)]/20
          [&::-webkit-scrollbar-track]:bg-transparent
        `,children:[(0,J.jsx)(`span`,{className:`sr-only`,children:`Loading navigation menu...`}),Array.from({length:a}).map((e,n)=>(0,J.jsxs)(`section`,{className:n===0?``:t?`mt-3`:`mt-2`,children:[t?(0,J.jsxs)(`div`,{className:`mb-1.5 flex items-center gap-2 px-2`,children:[(0,J.jsx)($,{className:`h-2 ${n%2==0?`w-16`:`w-20`}`}),(0,J.jsx)($,{className:`h-px flex-1`})]}):n===0?null:(0,J.jsx)(`div`,{className:`mx-auto mb-2 h-px w-8 bg-[var(--portal-primary)]/10`}),(0,J.jsx)(`div`,{className:`space-y-0.5`,children:Array.from({length:t&&n===0?3:2}).map((e,r)=>(0,J.jsxs)(`div`,{className:`
                    flex
                    items-center
                    gap-2
                    rounded-md
                    ${t?`px-2 py-1.5`:`justify-center px-0 py-1.5`}
                  `,children:[(0,J.jsx)($,{className:`h-7 w-7 flex-shrink-0 rounded-md`}),t&&(0,J.jsx)($,{className:`h-2.5 ${(n+r)%2==0?`w-24`:`w-16`}`})]},`sidebar-skeleton-item-${n}-${r}`))})]},`sidebar-skeleton-section-${n}`)),t?(0,J.jsxs)(`div`,{className:`mt-3`,children:[(0,J.jsxs)(`div`,{className:`mb-1.5 flex items-center gap-2 px-2`,children:[(0,J.jsx)($,{className:`h-2 w-12`}),(0,J.jsx)($,{className:`h-px flex-1`})]}),(0,J.jsxs)(`div`,{className:`flex items-center gap-2 px-2 py-1.5`,children:[(0,J.jsx)($,{className:`h-7 w-7 flex-shrink-0 rounded-md`}),(0,J.jsx)($,{className:`h-2.5 w-16`})]})]}):(0,J.jsx)(`div`,{className:`mx-auto mt-3 h-px w-8 bg-[var(--portal-primary)]/10`})]})]})},Fe=({isSidebarOpen:e,isMobile:t,isSidebarLoading:n,navContent:r,navRef:i,onLogout:a,isLoggingOut:o,accountItems:s,portalLabel:c,logoUrl:l,renderNavItem:u})=>{let{warehouseName:d,warehouseCode:f}=fe(),p=t||e;return n?(0,J.jsx)(Pe,{isMobile:t,showLabels:p,navRef:i,warehouseName:d??void 0,logoUrl:l}):(0,J.jsxs)(J.Fragment,{children:[(0,J.jsx)(`div`,{className:`pointer-events-none absolute inset-0 bg-white`}),(0,J.jsx)(`div`,{className:`
          relative
          mb-4
          flex-shrink-0
          transition-all
          duration-300
          ${!t&&!e?`flex justify-center`:`px-1`}
        `,children:(0,J.jsxs)(`div`,{className:`
            flex
            items-center
            gap-2.5
            ${!t&&!e?`justify-center`:``}
          `,children:[(0,J.jsx)(`div`,{className:`relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-[var(--portal-primary)]/15 bg-white p-1 shadow-[0_2px_10px_rgba(45,111,232,0.10)]`,children:(0,J.jsx)(`img`,{src:l,alt:`Logo`,className:`relative z-10 h-full w-full object-contain`,onError:e=>{e.target.src=X}})}),p&&(0,J.jsxs)(`div`,{className:`min-w-0`,children:[(0,J.jsx)(`h1`,{className:`text-[15px] font-bold leading-tight tracking-tight text-[#0F1B3D]`,children:`IndieKonnect`}),(0,J.jsx)(`p`,{className:`mt-0.5 text-[10.5px] font-semibold tracking-wide text-[var(--portal-primary)]`,children:c})]})]})}),p&&d&&(0,J.jsx)(`div`,{className:`relative mb-3 flex-shrink-0`,children:(0,J.jsxs)(`div`,{className:`flex items-center gap-2 rounded-lg border border-[var(--portal-primary)]/10 bg-[var(--portal-soft)] px-2.5 py-2`,title:`${d}${f?` (${f})`:``}`,children:[(0,J.jsx)(U,{"aria-hidden":`true`,className:`flex-shrink-0 text-[16px] text-[var(--portal-primary)]`}),(0,J.jsxs)(`div`,{className:`min-w-0`,children:[(0,J.jsx)(`p`,{className:`truncate text-[11.5px] font-semibold leading-tight text-[var(--portal-dark)]`,children:d}),f&&(0,J.jsx)(`p`,{className:`mt-0.5 text-[10px] leading-tight text-[#8C97B2]`,children:f})]})]})}),!p&&(0,J.jsx)(`div`,{className:`relative mb-3 h-px w-full flex-shrink-0 bg-[var(--portal-primary)]/10`}),(0,J.jsxs)(`div`,{ref:i,className:`
          relative
          min-h-0
          flex-1
          overflow-y-auto
          overflow-x-hidden
          overscroll-contain
          touch-pan-y
          px-0.5
          py-1
          ${t?`pb-8`:``}
          [&::-webkit-scrollbar]:w-1.5
          [&::-webkit-scrollbar-thumb]:rounded-full
          [&::-webkit-scrollbar-thumb]:bg-[var(--portal-primary)]/20
          [&::-webkit-scrollbar-track]:bg-transparent
        `,children:[r,(0,J.jsxs)(`div`,{className:`mt-2.5`,children:[p?(0,J.jsxs)(`h2`,{className:`mb-1 flex items-center gap-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8C97B2]`,children:[(0,J.jsx)(`span`,{children:`Account`}),(0,J.jsx)(`span`,{className:`h-px flex-1 bg-[var(--portal-primary)]/10`})]}):(0,J.jsx)(`div`,{className:`mx-auto mb-2 h-px w-8 bg-[var(--portal-primary)]/10`}),(0,J.jsx)(`div`,{children:s.map(e=>u(e,0,t))}),(0,J.jsxs)(`button`,{type:`button`,onClick:a,disabled:o,title:p?void 0:`Logout`,className:`
              group
              relative
              mt-0.5
              flex
              w-full
              items-center
              gap-2
              rounded-md
              transition-colors
              duration-200
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-[#E11D48]/40
              ${p?`px-2 py-1.5`:`justify-center px-0 py-1.5`}
              text-[#4A5778]
              hover:bg-[#FEF2F2]
              hover:text-[#E11D48]
              disabled:cursor-not-allowed
              disabled:opacity-60
            `,children:[(0,J.jsx)(`span`,{className:`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-[var(--portal-soft)] transition-colors duration-200 group-hover:bg-white`,children:o?(0,J.jsx)(`span`,{className:`h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#E11D48] border-t-transparent`}):(0,J.jsx)(j,{className:`text-[15px] text-[#E11D48]`})}),p&&(0,J.jsx)(`span`,{className:`truncate text-[12.5px] font-semibold tracking-wide`,children:o?`Logging out...`:`Logout`})]})]})]})]})},Ie=()=>{let{menuItems:e,loading:n}=me(),{role:i,theme:a,cssVars:o}=ge(),s=a.label,[c,l]=(0,q.useState)(X);(0,q.useEffect)(()=>{let e=!0;return(async()=>{try{let t=(await K.getLogo())?.data?.data?.logo;e&&t&&l(t)}catch(t){console.error(`Failed to fetch logo:`,t),e&&l(X)}})(),()=>{e=!1}},[]);let[u,d]=(0,q.useState)([]),[f,p]=(0,q.useState)(!1),[m,h]=(0,q.useState)(!1),[g,_]=(0,q.useState)(!0),[v,y]=(0,q.useState)(!1),b=le(),x=(0,q.useMemo)(()=>Array.isArray(e)?e:[],[e]),S=(0,q.useMemo)(()=>je(x),[x]),[C,ne]=(0,q.useState)(!1);(0,q.useEffect)(()=>{if(ne(!1),n)return;let e=0,t=window.requestAnimationFrame(()=>{e=window.requestAnimationFrame(()=>{ne(!0)})});return()=>{window.cancelAnimationFrame(t),e&&window.cancelAnimationFrame(e)}},[n,S,i]);let w=n||!C,T=e=>{if(!e)return!1;let t=b.pathname.toLowerCase();return e=e.toLowerCase(),t===e?!0:e.split(`/`).filter(Boolean).length<=1?!1:t.startsWith(`${e}/`)},E=e=>Array.isArray(e.children)&&e.children.length>0?e.children.some(e=>E(e)):T(e.path),re=(0,q.useMemo)(()=>x.filter(e=>Ae.includes(e.path)),[x]),ae=(0,q.useMemo)(()=>Ne(x.filter(e=>!Ae.includes(e.path))),[x]),D=(0,q.useRef)(null),O=(0,q.useRef)(0),k=()=>{_(e=>!e)},A=()=>{D.current&&(O.current=D.current.scrollTop),y(e=>!e)};(0,q.useEffect)(()=>{D.current&&(O.current=D.current.scrollTop),y(!1)},[b.pathname]),(0,q.useEffect)(()=>{let e=[],t=n=>{n.forEach(n=>{Array.isArray(n.children)&&n.children.length>0&&E(n)&&(e.push(n.path),t(n.children))})};t(x),e.length!==0&&d(t=>{let n=e.filter(e=>!t.includes(e));return n.length?[...t,...n]:t})},[b.pathname,S]),(0,q.useEffect)(()=>(v?(document.body.style.overflow=`hidden`,document.documentElement.style.overflow=`hidden`):(document.body.style.overflow=``,document.documentElement.style.overflow=``),()=>{document.body.style.overflow=``,document.documentElement.style.overflow=``}),[v]),(0,q.useEffect)(()=>{let e=e=>{e.key===`Escape`&&(f&&!m?p(!1):v&&y(!1))};return window.addEventListener(`keydown`,e),()=>{window.removeEventListener(`keydown`,e)}},[f,m,v]),(0,q.useEffect)(()=>{if(!v)return;let e=requestAnimationFrame(()=>{D.current&&(D.current.scrollTop=O.current)});return()=>cancelAnimationFrame(e)},[v,u,b.pathname,w]);let oe=e=>{D.current&&(O.current=D.current.scrollTop),d(t=>t.includes(e)?t.filter(t=>t!==e):[...t,e])},M=()=>{m||p(!0)},N=()=>{m||p(!1)},P=async()=>{if(!m)try{h(!0);let e=t();try{await ie.logout()}catch(e){console.error(`Logout API failed:`,e)}r(),p(!1),window.location.href=e}catch(e){console.error(`Logout failed:`,e),r(),window.location.href=t()}finally{h(!1)}},F=(e,t=0,n=!1)=>{let r=Array.isArray(e.children)&&e.children.length>0,i=u.includes(e.path),a=n||g||t>0,o=r&&E(e);return e.isHeading?(0,J.jsxs)(`div`,{className:`mb-0.5`,children:[!r&&(a?(0,J.jsxs)(`div`,{className:`
                  flex
                  items-center
                  gap-2
                  px-2
                  py-1.5
                  ${t>0?`ml-2.5`:``}
                `,children:[(0,J.jsx)(Z,{name:e.icon,className:`text-[15px] text-[var(--portal-primary)]/70`}),(0,J.jsx)(`span`,{className:`flex-1 text-left text-[11px] font-bold uppercase tracking-wider text-[#8C97B2]`,children:e.label})]}):(0,J.jsx)(`div`,{className:`mx-auto my-1 h-px w-8 bg-[var(--portal-primary)]/10`})),r&&a&&(0,J.jsx)(`div`,{className:t>0?`ml-[18px] space-y-0.5 border-l border-[var(--portal-primary)]/15 pl-2.5`:`space-y-0.5`,children:e.children.map(e=>F(e,t,n))})]},e.path):r?(0,J.jsxs)(`div`,{className:`mb-0.5`,children:[(0,J.jsxs)(`button`,{type:`button`,onClick:()=>oe(e.path),"aria-expanded":i,title:!a&&t===0?e.label:void 0,className:`
              group
              flex
              w-full
              items-center
              gap-2
              rounded-md
              px-2
              py-1.5
              transition-colors
              duration-200
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-[var(--portal-primary)]/40
              ${o?`bg-[var(--portal-pale)] text-[var(--portal-primary)]`:`text-[#4A5778] hover:bg-[var(--portal-pale)]/70 hover:text-[var(--portal-primary)]`}
              ${t>0?`ml-2.5`:``}
              ${!a&&t===0?`justify-center px-0`:``}
            `,children:[(0,J.jsx)(`span`,{className:`
                flex
                h-7
                w-7
                flex-shrink-0
                items-center
                justify-center
                rounded-md
                transition-colors
                duration-200
                ${o?`bg-white shadow-sm`:`bg-[var(--portal-soft)] group-hover:bg-white`}
              `,children:(0,J.jsx)(Z,{name:e.icon,className:`text-[16px] text-[var(--portal-primary)]`})}),a&&(0,J.jsxs)(J.Fragment,{children:[(0,J.jsx)(`span`,{className:`flex-1 text-left text-[12.5px] font-semibold tracking-wide`,children:e.label}),(0,J.jsx)(te,{"aria-hidden":`true`,className:`
                    flex-shrink-0
                    text-[14px]
                    text-[var(--portal-primary)]/60
                    transition-transform
                    duration-300
                    ease-out
                    motion-reduce:transition-none
                    ${i?`rotate-180`:``}
                  `})]})]}),a&&(0,J.jsx)(`div`,{className:`
                overflow-hidden
                transition-all
                duration-300
                ease-in-out
                motion-reduce:transition-none
                ${i?`mt-0.5 max-h-[800px] opacity-100`:`max-h-0 opacity-0`}
              `,children:(0,J.jsx)(`div`,{className:`ml-[18px] space-y-0.5 border-l border-[var(--portal-primary)]/15 pl-2.5`,children:e.children.map(e=>F(e,t+1,n))})})]},e.path):(0,J.jsx)(H,{to:e.path,title:!a&&t===0?e.label:void 0,onClick:()=>{n&&D.current&&(O.current=D.current.scrollTop)},className:({isActive:e})=>`
          group
          relative
          mb-0.5
          flex
          items-center
          gap-2
          rounded-md
          transition-colors
          duration-200
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-[var(--portal-primary)]/40
          ${t===0?`px-2 py-1.5`:`px-2.5 py-1.5`}
          ${e?`bg-[var(--portal-primary)] font-semibold text-white shadow-sm`:`text-[#4A5778] hover:bg-[var(--portal-pale)]/70 hover:text-[var(--portal-primary)]`}
          ${!a&&t===0?`justify-center px-0`:``}
        `,children:({isActive:n})=>(0,J.jsxs)(J.Fragment,{children:[t>0?(0,J.jsx)(`span`,{className:`
                  h-1.5
                  w-1.5
                  flex-shrink-0
                  rounded-full
                  transition-colors
                  duration-200
                  ${n?`bg-white`:`bg-[#8C97B2]/60 group-hover:bg-[var(--portal-primary)]/70`}
                `}):(0,J.jsx)(`span`,{className:`
                  flex
                  h-7
                  w-7
                  flex-shrink-0
                  items-center
                  justify-center
                  rounded-md
                  transition-colors
                  duration-200
                  ${n?`bg-white/20`:`bg-[var(--portal-soft)] group-hover:bg-white`}
                `,children:(0,J.jsx)(Z,{name:e.icon,className:`
                    text-[16px]
                    ${n?`text-white`:`text-[#4A5778] group-hover:text-[var(--portal-primary)]`}
                  `})}),a&&(0,J.jsx)(`span`,{className:`
                  truncate
                  text-[12.5px]
                  tracking-wide
                  ${n?`text-white`:``}
                `,children:e.label})]})},e.path)},I=e=>{let t=e||g;return(0,J.jsx)(J.Fragment,{children:ae.map((n,r)=>(0,J.jsxs)(`section`,{"aria-label":n.label,className:r===0?``:t?`mt-2.5`:`mt-2`,children:[t?(0,J.jsxs)(`h2`,{className:`mb-1 flex items-center gap-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8C97B2]`,children:[(0,J.jsx)(`span`,{children:n.label}),(0,J.jsx)(`span`,{className:`h-px flex-1 bg-[var(--portal-primary)]/10`})]}):r!==0&&(0,J.jsx)(`div`,{className:`mx-auto mb-2 h-px w-8 bg-[var(--portal-primary)]/10`}),(0,J.jsx)(`div`,{children:n.items.map(t=>F(t,0,e))})]},n.key))})},se=I(!1),R=I(!0);return(0,J.jsxs)(`div`,{"data-sidebar-role":i,style:o,className:`min-h-screen bg-[var(--portal-soft)] font-sans text-[#0F1B3D]`,children:[(0,J.jsx)(`nav`,{"aria-label":`Main navigation`,"aria-busy":w,"data-sidebar-loading":w?`true`:`false`,className:`
          fixed
          left-0
          top-0
          bottom-0
          z-[9999]
          hidden
          h-screen
          flex-col
          overflow-hidden
          overscroll-contain
          border-r
          border-[var(--portal-primary)]/10
          bg-white
          px-3
          pt-5
          pb-4
          transition-all
          duration-300
          ease-in-out
          motion-reduce:transition-none
          md:flex
          ${g?`w-[260px]`:`w-[76px]`}
        `,children:(0,J.jsx)(Fe,{isSidebarOpen:g,isMobile:!1,isSidebarLoading:w,navContent:se,onLogout:M,isLoggingOut:m,accountItems:re,portalLabel:s,logoUrl:c,renderNavItem:F})}),(0,J.jsx)(`div`,{className:`
          fixed
          inset-0
          z-[99999]
          touch-none
          bg-[#0F1B3D]/40
          backdrop-blur-[2px]
          transition-opacity
          duration-300
          md:hidden
          ${v?`opacity-100`:`pointer-events-none opacity-0`}
        `,onClick:A,"aria-hidden":`true`}),(0,J.jsxs)(`nav`,{"aria-label":`Main navigation`,"aria-busy":w,"data-sidebar-loading":w?`true`:`false`,className:`
          fixed
          left-0
          top-0
          bottom-0
          z-[99999]
          flex
          h-screen
          w-[270px]
          flex-col
          overflow-hidden
          overscroll-contain
          border-r
          border-[var(--portal-primary)]/10
          bg-white
          px-3
          pt-5
          pb-4
          transition-transform
          duration-300
          ease-in-out
          motion-reduce:transition-none
          md:hidden
          ${v?`translate-x-0`:`-translate-x-full`}
        `,children:[(0,J.jsx)(`button`,{type:`button`,onClick:A,className:`absolute right-3 top-3 z-10 rounded-full p-1.5 text-[#4A5778] transition-colors hover:bg-[var(--portal-pale)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-primary)]/40`,"aria-label":`Close sidebar`,children:(0,J.jsx)(ee,{className:`text-[20px]`})}),(0,J.jsx)(Fe,{isSidebarOpen:!0,isMobile:!0,isSidebarLoading:w,navContent:R,navRef:D,onLogout:M,isLoggingOut:m,accountItems:re,portalLabel:s,logoUrl:c,renderNavItem:F})]}),(0,J.jsxs)(`div`,{className:`
          flex
          min-h-screen
          w-full
          flex-col
          transition-all
          duration-300
          ease-in-out
          motion-reduce:transition-none
          ${g?`md:ml-[260px] md:w-[calc(100%-260px)]`:`md:ml-[76px] md:w-[calc(100%-76px)]`}
        `,children:[(0,J.jsx)(Y,{isSidebarOpen:g,onToggleSidebar:k,isMobileSidebarOpen:v,onToggleMobileSidebar:A}),(0,J.jsx)(`main`,{className:`flex-1 bg-white pt-[62px]`,children:(0,J.jsx)(`div`,{className:`mx-auto max-w-full`,children:(0,J.jsx)(L,{})},`${b.pathname}${b.search}`)})]}),f&&(0,J.jsxs)(`div`,{className:`fixed inset-0 z-[100000] flex items-center justify-center p-4`,role:`dialog`,"aria-modal":`true`,"aria-labelledby":`logout-title`,children:[(0,J.jsx)(`div`,{className:`absolute inset-0 bg-[#0F1B3D]/40 backdrop-blur-[2px]`,onClick:N}),(0,J.jsxs)(`div`,{className:`relative w-full max-w-[380px] overflow-hidden rounded-2xl border border-[var(--portal-primary)]/10 bg-white shadow-[0_20px_60px_rgba(45,111,232,0.18)]`,children:[(0,J.jsx)(`div`,{className:`h-1 w-full bg-gradient-to-r from-[var(--portal-primary)] via-[var(--portal-light)] to-[var(--portal-mid)]`}),(0,J.jsx)(`button`,{type:`button`,onClick:N,disabled:m,className:`absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full text-[#4A5778] transition-colors hover:bg-[var(--portal-pale)] hover:text-[var(--portal-primary)] disabled:cursor-not-allowed disabled:opacity-50`,"aria-label":`Close`,children:(0,J.jsx)(ee,{className:`text-[16px]`})}),(0,J.jsxs)(`div`,{className:`px-6 pb-5 pt-6`,children:[(0,J.jsx)(`div`,{className:`relative mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--portal-pale)]`,children:(0,J.jsx)(j,{className:`text-[22px] text-[var(--portal-primary)]`})}),(0,J.jsx)(`h2`,{id:`logout-title`,className:`text-center text-lg font-bold text-[#0F1B3D]`,children:`Log out?`}),(0,J.jsxs)(`p`,{className:`mt-2 px-2 text-center text-[13px] leading-5 text-[#4A5778]`,children:[`You're about to log out of the`,` `,(0,J.jsx)(`span`,{className:`font-bold text-[var(--portal-primary)]`,children:s}),`.`]}),(0,J.jsx)(`p`,{className:`mt-1 text-center text-[11px] text-[#8C97B2]`,children:`You'll need to log in again to continue.`}),(0,J.jsxs)(`div`,{className:`mt-6 flex items-center gap-2.5`,children:[(0,J.jsx)(`button`,{type:`button`,onClick:N,disabled:m,className:`flex-1 rounded-lg border border-[var(--portal-primary)]/15 bg-white px-4 py-2.5 text-[13px] font-bold text-[#4A5778] transition-colors duration-200 hover:bg-[var(--portal-soft)] hover:text-[var(--portal-primary)] disabled:cursor-not-allowed disabled:opacity-50`,children:`Cancel`}),(0,J.jsx)(`button`,{type:`button`,onClick:P,disabled:m,className:`flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--portal-primary)] px-4 py-2.5 text-[13px] font-bold text-white transition-colors duration-200 hover:bg-[var(--portal-dark)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60`,children:m?(0,J.jsxs)(J.Fragment,{children:[(0,J.jsx)(`span`,{className:`h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/80 border-t-transparent`}),`Logging out...`]}):(0,J.jsxs)(J.Fragment,{children:[(0,J.jsx)(j,{className:`text-[15px]`}),`Log out`]})})]})]})]})]})]})};export{Ie as default};