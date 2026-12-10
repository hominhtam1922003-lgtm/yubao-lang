# BÁO CÁO QUÉT NỘI DUNG THEO NHÓM TUỔI 4–6 & 7–11 (ZH · EN · JA)

> **Ngày quét:** 2026-12-10 · **Phạm vi:** 100% kho cơ bản 3 ngôn ngữ (`3.989` từ lõi, `6.933` câu ví dụ, `60` chủ đề/unit, `64` bài đọc/truyện, `60` cụm Radio/Nhập vai, Chặng 0, `16` màn hình nội dung). **Chỉ quét + liệt kê ca lọt (chưa sửa dữ kiện).**

## 1. Tổng quan 3 lỗ hổng gốc khiến nội dung người lớn lọt vào 4–6 & 7–11

1. **Gắn nhãn `ageBand` theo chặng thô sơ:** Trong `3.989` từ lõi 3 ngôn ngữ, chỉ có **21 từ** (`0,53%`: `13` `12+` + `8` `adult`) được gắn nhãn tuổi lớn; `1.048` từ Chặng 1 gắn gần như phẳng `4-6` và `2.920` từ Chặng 2–4 gắn gần như phẳng `7-11` — kể cả toàn bộ các unit Công sở, Đàm phán, Phỏng vấn, Kính ngữ doanh nghiệp và từ thuế/ngoại hối/M&A.
2. **`GATE_RULES` trong `src/services/ageContentGate.ts` quá hẹp:** chỉ chặn 4 cụm hẹp (rượu/thuốc lá, hẹn hò, kết hôn/ly hôn, và 11 từ khóa công sở kiểu `合同/报价/信用卡`), để lọt toàn bộ cụm công sở/tài chính/thuế/M&A/tăng ca/sa thải/phỏng vấn/đàm phán/nâng ly (`invoice`, `消費税`, `為替`, `領収書`, `merger`, `monetize`, `残業`, `昇進`, `貴社/弊社`, `老板`, `经理`, `爱人`, `乾杯`...).
3. **11/16 màn hình nội dung KHÔNG gọi `ageContentGate` và 0/16 màn hình ẩn Chủ đề/Chặng người lớn:** `StoriesScreen`, `LangStoriesScreen`, `RadioScreen`, `LangRadioScreen`, `MatchMadnessScreen`, `LangMatchMadnessScreen`, `ReviewScreen`, `FoundationLessonScreen`, `HanziLabScreen`, `PinyinLabScreen`, `LangLabScreen` bỏ qua hoàn toàn cổng lọc tuổi; `LearningPathScreen` & `LangPathScreen` vẫn mở trọn cả 4 Chặng / 60 chủ đề cho cả trẻ 4–6 và 7–11 tuổi.

## 2. Bảng tổng hợp số ca lọt theo nhóm tuổi

| Hạng mục quét | Nhóm **4–6 tuổi (Mầm non)** | Nhóm **7–11 tuổi (Tiểu học)** | Ghi chú |
|---|---:|---:|---|
| **Chủ đề / Unit người lớn hoặc vượt tầm đang mở trên lộ trình** | **15** / 60 *(ZH 6 · EN 6 · JA 3)* | **11** / 60 | `LearningPathScreen` & `LangPathScreen` mở cả 4 Chặng cho trẻ em |
| **Từ vựng lõi lọt qua `filter*WordsForAgeBand`** | **18** *(ZH 5 · EN 2 · JA 11)* | **109** *(ZH 14 · EN 41 · JA 54)* | Đã trừ sạch false-positive (`mũ bảo hiểm`, `post office`, `メンバー`, `丈夫` JA...) |
| **Câu ví dụ lọt qua cổng** | **49** *(ZH 10 · EN 8 · JA 31)* | **578** *(ZH 40 · EN 309 · JA 229)* | Sống sót sau bộ lọc `ageContentGate` |
| **Bài đọc / Truyện / Radio / Hội thoại / Ngữ pháp / Chặng 0 (không lọc tuổi)** | **63** *(ZH bài/Radio 27 · ZH đọc 6 · EN 19 · JA 10 · F0 1)* | **36** *(ZH bài/Radio 14 · ZH đọc 4 · EN 13 · JA 5 · F0 0)* | Các màn hình Truyện/Radio/Nhập vai chưa gọi `ageContentGate` |
| **TỔNG CA LỌT (từ + ví dụ + bài/truyện/radio)** | **130** *(+ **15** chủ đề/unit)* | **723** *(+ **11** chủ đề/unit)* | Chi tiết từng mục trong JSON & các bảng bên dưới |

## 3. Danh sách toàn bộ Chủ đề / Unit người lớn hoặc vượt tầm đang mở cho trẻ

| NN | Chặng | Chủ đề / Unit | Tiêu đề | Lọt `4–6` | Lọt `7–11` | Từ khóa kích hoạt |
|---|---|---|---|---|---|---|
| ZH | S2 | Topic 12 | Công việc & nghề nghiệp | CÓ | CÓ | `đồng nghiệp` |
| ZH | S2 | Topic 14 | Nhà ở: thuê nhà & hỏi tiện nghi | CÓ | CÓ | `thuê nhà` |
| ZH | S2 | Topic 15 | Điện thoại, mạng xã hội & internet | CÓ | — | `mạng xã hội` |
| ZH | S2 | Topic 16 | Mua sắm online & nhận hàng | CÓ | CÓ | `thanh toán thẻ` |
| ZH | S3 | Topic 21 | Du lịch: khách sạn, vé & điểm tham quan | CÓ | — | `khách sạn` |
| ZH | S4 | Topic 26 | Dự định & ước mơ tương lai | CÓ | CÓ | `mục tiêu nghề nghiệp` |
| EN | S2 | Unit 5 | Du lịch, Sân bay & Khách sạn | CÓ | — | `Khách sạn` |
| EN | S3 | Unit 9 | Công việc, Văn phòng & Sự nghiệp | CÓ | CÓ | `Văn phòng` |
| EN | S3 | Unit 10 | Công nghệ, Internet & Làm việc từ xa | CÓ | CÓ | `Làm việc từ xa` |
| EN | S4 | Unit 13 | Đàm phán, Thương mại & Thuyết trình | CÓ | CÓ | `Đàm phán` |
| EN | S4 | Unit 14 | Học thuật, Môi trường & Vấn đề Toàn cầu | CÓ | — | `Học thuật` |
| EN | S4 | Unit 16 | Lưu loát, Phỏng vấn & Giao tiếp Tự tin | CÓ | CÓ | `Phỏng vấn` |
| JA | S3 | Unit 12 | Công việc, Công sở & Văn hóa Nhật | CÓ | CÓ | `Công sở` |
| JA | S4 | Unit 14 | Kính ngữ Keigo (尊敬語 · 謙譲語) | CÓ | CÓ | `doanh nghiệp` |
| JA | S4 | Unit 16 | Đàm thoại Tự nhiên & Phỏng vấn Nhật Bản | CÓ | CÓ | `Phỏng vấn` |

## 4. Danh sách đầy đủ 18 từ vựng lọt vào nhóm 4–6 tuổi (Mầm non)

| NN | Chặng | Mã từ | Từ | Nghĩa VI | Nhãn `ageBand` hiện tại | Nhóm lỗi / Từ khóa |
|---|---|---|---|---|---|---|
| ZH | S1 | `w-184` | 公司 | công ty | `4-6` | `C:公司` |
| ZH | S1 | `w-222` | 学生 | học sinh, sinh viên | `4-6` | `E:sinh viên` |
| ZH | S1 | `w-235` | 大学 | đại học | `4-6` | `E:大学` |
| ZH | S1 | `w-332` | 饭店 | nhà hàng, khách sạn | `4-6` | `E:khách sạn` |
| ZH | S1 | `w-339` | 大学生 | sinh viên | `4-6` | `E:大学` |
| EN | S1 | `en-s1-u1-13` | partner | bạn đồng hành / đối tác | `4-6` | `C:đối tác` |
| EN | S1 | `en-s1-u3-b52` | invoice | hóa đơn thuế / chứng từ | `4-6` | `D:invoice` |
| JA | S1 | `ja-u1-x20` | 大学 | trường đại học | `4-6` | `E:大学` |
| JA | S1 | `ja-u1-x47` | 会社員 | nhân viên công ty | `4-6` | `C:会社` |
| JA | S1 | `ja-u2-x60` | 乾杯 | cạn ly / chúc mừng | `4-6` | `A:乾杯` |
| JA | S1 | `ja-u1-b11` | 職業 | nghề nghiệp | `4-6` | `C:職業` |
| JA | S1 | `ja-u3-b51` | 消費税 | thuế tiêu dùng (VAT) | `4-6` | `D:消費税` |
| JA | S1 | `ja-u3-b52` | 免税 | miễn thuế du lịch (Tax-Free) | `4-6` | `D:免税` |
| JA | S1 | `ja-u3-b54` | 為替 | hối đoái, giao dịch ngoại hối | `4-6` | `D:為替` |
| JA | S1 | `ja-u3-b57` | 予算 | ngân sách dự kiến | `4-6` | `D:予算` |
| JA | S1 | `ja-u3-b58` | 領収書 | hóa đơn đỏ / biên nhận | `4-6` | `D:領収書` |
| JA | S1 | `ja-u3-b69` | 通販 | mua sắm trực tuyến | `4-6` | `E:通販` |
| JA | S1 | `ja-u3-b70` | 営業時間 | giờ mở cửa kinh doanh | `4-6` | `C:営業` |

## 5. Danh sách đầy đủ 109 từ vựng lọt vào nhóm 7–11 tuổi (Tiểu học)

| NN | Chặng | Mã từ | Từ | Nghĩa VI | Nhãn `ageBand` hiện tại | Nhóm lỗi / Từ khóa |
|---|---|---|---|---|---|---|
| ZH | S1 | `w-184` | 公司 | công ty | `4-6` | `C:公司` |
| ZH | S2 | `w2-047` | 同事 | đồng nghiệp | `7-11` | `C:同事` |
| ZH | S2 | `w2-053` | 银行卡 | thẻ ngân hàng | `7-11` | `D:银行卡` |
| ZH | S2 | `w2-c012` | 公司 | công ty | `7-11` | `C:公司` |
| ZH | S2 | `w2-c015` | 老板 | sếp, ông chủ / bà chủ | `7-11` | `C:老板` |
| ZH | S3 | `w3-167` | 会议 | cuộc họp, hội nghị | `7-11` | `C:会议` |
| ZH | S3 | `w3-201` | 办公室 | văn phòng | `7-11` | `C:办公室` |
| ZH | S3 | `w3-259` | 经理 | giám đốc, quản lý | `7-11` | `C:经理` |
| ZH | S4 | `w4-050` | 分开 | chia tay, tách ra | `7-11` | `B:chia tay` |
| ZH | S4 | `w4-062` | 部长 | bộ trưởng, trưởng phòng | `7-11` | `C:trưởng phòng` |
| ZH | S4 | `w4-087` | 爱人 | vợ/chồng, người yêu | `7-11` | `B:爱人` |
| ZH | S4 | `w4-090` | 开会 | họp, mở cuộc họp | `7-11` | `C:开会` |
| ZH | S4 | `w4-143` | 护照 | hộ chiếu | `7-11` | `D:护照` |
| ZH | S4 | `w4-c013` | 职业 | nghề nghiệp | `7-11` | `C:职业` |
| EN | S1 | `en-s1-u1-13` | partner | bạn đồng hành / đối tác | `4-6` | `C:đối tác` |
| EN | S1 | `en-s1-u3-b52` | invoice | hóa đơn thuế / chứng từ | `4-6` | `D:invoice` |
| EN | S2 | `en-s2-u5-4` | customs | hải quan | `7-11` | `D:customs` |
| EN | S2 | `en-s2-u5-15` | visa | thị thực / visa | `7-11` | `D:visa` |
| EN | S2 | `en-s2-u7-57` | insurance | bảo hiểm | `7-11` | `D:insurance` |
| EN | S3 | `en-s3-u9-1` | career | sự nghiệp | `7-11` | `C:career` |
| EN | S3 | `en-s3-u9-2` | resume | hồ sơ xin việc | `7-11` | `C:resume` |
| EN | S3 | `en-s3-u9-5` | recruiter | nhà tuyển dụng | `7-11` | `C:recruiter` |
| EN | S3 | `en-s3-u9-8` | part-time | bán thời gian | `7-11` | `C:part-time` |
| EN | S3 | `en-s3-u9-9` | internship | kỳ thực tập | `7-11` | `C:internship` |
| EN | S3 | `en-s3-u9-10` | department | phòng ban | `7-11` | `C:department` |
| EN | S3 | `en-s3-u9-15` | presentation | bài thuyết trình | `7-11` | `C:presentation` |
| EN | S3 | `en-s3-u9-16` | agenda | chương trình cuộc họp | `7-11` | `C:cuộc họp` |
| EN | S3 | `en-s3-u9-17` | client | khách hàng doanh nghiệp | `7-11` | `C:client` |
| EN | S3 | `en-s3-u9-19` | company | công ty | `7-11` | `C:company` |
| EN | S3 | `en-s3-u9-20` | startup | công ty khởi nghiệp | `7-11` | `C:startup` |
| EN | S3 | `en-s3-u9-21` | office | văn phòng | `7-11` | `C:office` |
| EN | S3 | `en-s3-u9-23` | overtime | làm thêm giờ | `7-11` | `C:overtime` |
| EN | S3 | `en-s3-u9-24` | bonus | tiền thưởng | `7-11` | `C:bonus` |
| EN | S3 | `en-s3-u9-27` | retire | nghỉ hưu | `7-11` | `C:retire` |
| EN | S3 | `en-s3-u9-28` | resign | từ chức / nghỉ việc | `7-11` | `C:resign` |
| EN | S3 | `en-s3-u9-29` | hire | tuyển dụng | `7-11` | `C:hire` |
| EN | S3 | `en-s3-u9-52` | lawyer | luật sư | `7-11` | `D:lawyer` |
| EN | S3 | `en-s3-u9-55` | entrepreneur | doanh nhân khởi nghiệp | `7-11` | `C:entrepreneur` |
| EN | S3 | `en-s3-u9-59` | profit | lợi nhuận | `7-11` | `C:profit` |
| EN | S3 | `en-s3-u12-b59` | revenue | doanh thu | `7-11` | `C:revenue` |
| EN | S3 | `en-s3-u12-b61` | promotion | thăng chức / khuyến mãi | `7-11` | `C:promotion` |
| EN | S3 | `en-s3-u12-b64` | onboarding | hội nhập nhân viên mới | `7-11` | `C:onboarding` |
| EN | S3 | `en-s3-u12-t60` | turnover | doanh thu / tỷ lệ nghỉ việc | `7-11` | `C:turnover` |
| EN | S3 | `en-s3-u12-t64` | subsidiary | công ty con chi nhánh | `7-11` | `C:subsidiary` |
| EN | S3 | `en-s3-u12-t65` | merger | sự sáp nhập doanh nghiệp | `7-11` | `C:merger` |
| EN | S3 | `en-s3-u12-t67` | monetize | thương mại hóa tạo doanh thu | `7-11` | `C:monetize` |
| EN | S4 | `en-s4-u13-1` | partnership | quan hệ đối tác | `7-11` | `C:partnership` |
| EN | S4 | `en-s4-u13-8` | investment | khoản đầu tư | `7-11` | `D:investment` |
| EN | S4 | `en-s4-u13-9` | margin | biên lợi nhuận | `7-11` | `C:lợi nhuận` |
| EN | S4 | `en-s4-u13-12` | executive | giám đốc điều hành | `7-11` | `C:executive` |
| EN | S4 | `en-s4-u13-41` | merge | sáp nhập | `7-11` | `C:sáp nhập` |
| EN | S4 | `en-s4-u13-59` | audit | kiểm toán đánh giá | `7-11` | `D:audit` |
| EN | S4 | `en-s4-u14-24` | inflation | lạm phát | `7-11` | `D:inflation` |
| EN | S4 | `en-s4-u14-28` | policy | chính sách công | `7-11` | `D:policy` |
| EN | S4 | `en-s4-u15-t46` | circular economy | kinh tế tuần hoàn | `7-11` | `D:kinh tế` |
| JA | S1 | `ja-u1-x47` | 会社員 | nhân viên công ty | `4-6` | `C:会社` |
| JA | S1 | `ja-u2-x60` | 乾杯 | cạn ly / chúc mừng | `4-6` | `A:乾杯` |
| JA | S1 | `ja-u1-b11` | 職業 | nghề nghiệp | `4-6` | `C:職業` |
| JA | S1 | `ja-u3-b51` | 消費税 | thuế tiêu dùng (VAT) | `4-6` | `D:消費税` |
| JA | S1 | `ja-u3-b52` | 免税 | miễn thuế du lịch (Tax-Free) | `4-6` | `D:免税` |
| JA | S1 | `ja-u3-b54` | 為替 | hối đoái, giao dịch ngoại hối | `4-6` | `D:為替` |
| JA | S1 | `ja-u3-b57` | 予算 | ngân sách dự kiến | `4-6` | `D:予算` |
| JA | S1 | `ja-u3-b58` | 領収書 | hóa đơn đỏ / biên nhận | `4-6` | `D:領収書` |
| JA | S1 | `ja-u3-b70` | 営業時間 | giờ mở cửa kinh doanh | `4-6` | `C:営業` |
| JA | S2 | `ja-u5-x38` | パスポート | hộ chiếu | `7-11` | `D:パスポート` |
| JA | S2 | `ja-u5-b17` | 税関 | hải quan | `7-11` | `D:税` |
| JA | S3 | `ja-u11-x27` | 保険証 | thẻ bảo hiểm y tế | `7-11` | `D:保険` |
| JA | S3 | `ja-u12-x1` | 社長 | giám đốc / tổng giám đốc | `7-11` | `C:社長` |
| JA | S3 | `ja-u12-x2` | 部長 | trưởng phòng | `7-11` | `C:部長` |
| JA | S3 | `ja-u12-x3` | 上司 | cấp trên / sếp | `7-11` | `C:上司` |
| JA | S3 | `ja-u12-x4` | 同僚 | đồng nghiệp | `7-11` | `C:同僚` |
| JA | S3 | `ja-u12-x9` | 事務所 | văn phòng | `7-11` | `C:văn phòng` |
| JA | S3 | `ja-u12-x10` | 会議室 | phòng họp | `7-11` | `C:会議` |
| JA | S3 | `ja-u12-x11` | 出張 | đi công tác | `7-11` | `C:出張` |
| JA | S3 | `ja-u12-x12` | 残業 | làm thêm giờ (OT) | `7-11` | `C:残業` |
| JA | S3 | `ja-u12-x13` | 給料 | tiền lương | `7-11` | `C:給料` |
| JA | S3 | `ja-u12-x14` | ボーナス | tiền thưởng | `7-11` | `C:ボーナス` |
| JA | S3 | `ja-u12-x16` | 出勤 | đi làm / chấm công sáng | `7-11` | `C:出勤` |
| JA | S3 | `ja-u12-x17` | 退勤 | tan làm | `7-11` | `C:退勤` |
| JA | S3 | `ja-u12-x25` | 締め切り | hạn chót (deadline) | `7-11` | `C:deadline` |
| JA | S3 | `ja-u12-x28` | アルバイト | việc làm thêm bán thời gian | `7-11` | `C:アルバイト` |
| JA | S3 | `ja-u12-x29` | 就職 | xin việc / tìm việc làm | `7-11` | `C:就職` |
| JA | S3 | `ja-u12-x30` | 転職 | chuyển việc | `7-11` | `C:転職` |
| JA | S3 | `ja-u12-x31` | 履歴書 | sơ yếu lý lịch (CV) | `7-11` | `C:履歴書` |
| JA | S3 | `ja-u12-x32` | 採用 | tuyển dụng | `7-11` | `C:採用` |
| JA | S3 | `ja-u12-x34` | 取引 | giao dịch kinh doanh | `7-11` | `C:取引` |
| JA | S3 | `ja-u12-x35` | 営業 | kinh doanh / bán hàng (sales) | `7-11` | `C:営業` |
| JA | S3 | `ja-u12-b78` | 議事録 | biên bản cuộc họp | `7-11` | `C:議事録` |
| JA | S3 | `ja-u12-b79` | 企画 | lập kế hoạch / ý tưởng dự án | `7-11` | `C:企画` |
| JA | S3 | `ja-u12-b81` | 請求書 | hóa đơn thanh toán (invoice) | `7-11` | `D:請求書` |
| JA | S3 | `ja-u12-b84` | 昇進 | thăng chức | `7-11` | `C:昇進` |
| JA | S3 | `ja-u12-b85` | 業績 | kết quả kinh doanh | `7-11` | `C:業績` |
| JA | S3 | `ja-u12-b86` | 売上 | doanh số bán hàng | `7-11` | `C:売上` |
| JA | S3 | `ja-u12-b87` | 予算案 | phương án ngân sách | `7-11` | `D:予算` |
| JA | S3 | `ja-u12-b88` | 顧客 | khách hàng doanh nghiệp | `7-11` | `C:顧客` |
| JA | S3 | `ja-u12-b97` | 定例会議 | cuộc họp định kỳ | `7-11` | `C:会議` |
| JA | S4 | `ja-u14-x44` | 訪問 | ghé thăm (đối tác/nhà) | `7-11` | `C:đối tác` |
| JA | S4 | `ja-u14-x53` | 貴社 | quý công ty (văn viết) | `7-11` | `C:貴社` |
| JA | S4 | `ja-u14-x54` | 弊社 | công ty chúng tôi (khiêm nhường) | `7-11` | `C:弊社` |
| JA | S4 | `ja-u14-x55` | 御社 | quý công ty (văn nói/phỏng vấn) | `7-11` | `C:御社` |
| JA | S4 | `ja-u14-x56` | 担当部署 | bộ phận phụ trách | `7-11` | `C:部署` |
| JA | S4 | `ja-u15-x26` | 経済 | kinh tế | `7-11` | `D:経済` |
| JA | S4 | `ja-u16-x7` | キャリア | sự nghiệp | `7-11` | `C:sự nghiệp` |
| JA | S4 | `ja-u16-x8` | 面接官 | người phỏng vấn | `7-11` | `C:面接` |
| JA | S4 | `ja-u16-x42` | 起業 | khởi nghiệp | `7-11` | `C:起業` |
| JA | S4 | `ja-u16-x60` | 乾杯しよう | cùng nâng ly chúc mừng nào | `7-11` | `A:乾杯` |
| JA | S4 | `ja-u14-b42` | 先方 | phía đối tác bên kia | `7-11` | `C:先方` |
| JA | S4 | `ja-u16-b77` | 企業研究 | tìm hiểu doanh nghiệp | `7-11` | `C:企業` |
| JA | S4 | `ja-u16-b84` | 交渉力 | kỹ năng đàm phán | `7-11` | `C:交渉` |

## 6. Truyện / Bài đọc / Radio không có cổng tuổi lọt vào 7–11 (và 4–6)

| NN | Chặng | Nguồn | Mã / Unit | Tiêu đề | Nhóm lỗi / Từ khóa |
|---|---|---|---|---|---|
| ZH | S2 | `StoriesScreen` | `r-t12` (T12) | 王老师的工作 | `C:同事` |
| ZH | S2 | `StoriesScreen` | `r-t14` (T14) | 看房间 | `D:房租` |
| ZH | S2 | `StoriesScreen` | `r-t16` (T16) | 小美网购 | `D:银行卡` |
| ZH | S3 | `StoriesScreen` | `r-t24` (T24) | 昨天的故事 | `C:办公室` |
| EN | S2 | `LangStoriesScreen` | U5 (story) | Du lịch, Sân bay & Khách sạn | `D:passport` |
| EN | S2 | `LangRadioScreen` | U5 (radio) | Du lịch, Sân bay & Khách sạn | `D:passport` |
| EN | S2 | `LangStoriesScreen` | U8 (story) | Sở thích, Phim ảnh & Cuối tuần | `D:passport` |
| EN | S2 | `LangRadioScreen` | U8 (radio) | Sở thích, Phim ảnh & Cuối tuần | `D:passport` |
| EN | S3 | `LangStoriesScreen` | U9 (story) | Công việc, Văn phòng & Sự nghiệp | `C:client` |
| EN | S3 | `LangRadioScreen` | U9 (radio) | Công việc, Văn phòng & Sự nghiệp | `C:Phỏng vấn` |
| EN | S3 | `LangStoriesScreen` | U11 (story) | Quan điểm, Tranh luận & Kể chuyện quá khứ | `C:office` |
| EN | S3 | `LangRadioScreen` | U11 (radio) | Quan điểm, Tranh luận & Kể chuyện quá khứ | `C:office` |
| EN | S4 | `LangStoriesScreen` | U13 (story) | Đàm phán, Thương mại & Thuyết trình | `C:đàm phán`, `D:budget` |
| EN | S4 | `LangStoriesScreen` | U15 (story) | Cụm Động Từ & Thành Ngữ Bản Xứ | `C:công sở` |
| EN | S4 | `LangRadioScreen` | U15 (radio) | Cụm Động Từ & Thành Ngữ Bản Xứ | `C:công sở` |
| EN | S4 | `LangStoriesScreen` | U16 (story) | Lưu loát, Phỏng vấn & Giao tiếp Tự tin | `C:phỏng vấn` |
| EN | S4 | `LangRadioScreen` | U16 (radio) | Lưu loát, Phỏng vấn & Giao tiếp Tự tin | `C:phỏng vấn` |
| JA | S3 | `LangStoriesScreen` | U12 (story) | Công việc, Công sở & Văn hóa Nhật | `C:cuộc họp` |
| JA | S4 | `LangStoriesScreen` | U14 (story) | Kính ngữ Keigo (尊敬語 · 謙譲語) | `C:đối tác` |
| JA | S4 | `LangRadioScreen` | U14 (radio) | Kính ngữ Keigo (尊敬語 · 謙譲語) | `C:doanh nghiệp` |
| JA | S4 | `LangStoriesScreen` | U16 (story) | Đàm thoại Tự nhiên & Phỏng vấn Nhật Bản | `C:Phỏng vấn` |
| JA | S4 | `LangRadioScreen` | U16 (radio) | Đàm thoại Tự nhiên & Phỏng vấn Nhật Bản | `C:Phỏng vấn` |

## 7. Khuyến nghị xử lý (chờ lệnh)

1. **Gắn lại `ageBand` theo nghĩa thật (không gắn phẳng theo Chặng):** nâng `18` từ `4-6` (đặc biệt `invoice`, `消費税`, `免税`, `為替`, `予算`, `領収書`, `乾杯`, `営業時間`, `公司`) và `109` từ `7-11` công sở/tài chính/M&A/tình cảm người lớn lên đúng `12+` hoặc `adult`.
2. **Mở rộng `GATE_RULES` trong `src/services/ageContentGate.ts`:** phủ đủ nhóm Công sở/Kinh doanh/Tài chính/Thuế/M&A/Nâng ly cho `4-6` và `7-11`.
3. **Đóng cổng trên 11 màn hình còn hở + ẩn chủ đề người lớn trên lộ trình:** lọc theo `ageBand` trên `StoriesScreen`, `LangStoriesScreen`, `RadioScreen`, `LangRadioScreen`, `MatchMadnessScreen`, `LangMatchMadnessScreen`, `ReviewScreen`, và ẩn `10` chủ đề/unit công sở/đàm phán/phỏng vấn/Keigo doanh nghiệp khỏi hồ sơ `4-6` & `7-11` (và thêm `5` chủ đề vượt tầm khỏi `4-6`).
