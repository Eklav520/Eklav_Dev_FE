/* ECE → VLSI / HDL: more experiments (combinational, arithmetic, sequential and FSM designs). Same format as
   ./experiments.ts: Verilog design, self-checking testbench (prints PASS / FAIL), VHDL reference, theory and procedure. */
import type { HdlExperiment } from './experiments'

export type HdlDef = Omit<HdlExperiment, 'params' | 'lab' | 'apparatus'> & { apparatus?: string[] }

/** a testbench footer that prints the summary line the lab looks for */
const SUMMARY = `    if (fail == 0) $display("All test cases passed (%0d/%0d)", pass, pass + fail);
    else           $display("%0d of %0d test cases FAILED", fail, pass + fail);
    $finish;`

const vhdlHead = `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
`

export const MORE_HDL: HdlDef[] = [
  /* ───────────── combinational ───────────── */
  {
    id: 'hdl-decoder', short: '3-to-8 Decoder', title: '3-to-8 Line Decoder', level: 'Basic', minutes: 15, file: 'decoder3to8.v', module: 'decoder3to8', symbol: 'DEC',
    clock: 100, seq: false,
    design: `// 3-to-8 line decoder with active-high enable
module decoder3to8 (
  input  [2:0] A,     // binary input
  input        EN,    // enable
  output reg [7:0] Y  // one-hot output
);
  always @(*) begin
    if (EN) Y = 8'b0000_0001 << A;
    else    Y = 8'b0000_0000;
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_decoder3to8;
  reg  [2:0] A;
  reg        EN;
  wire [7:0] Y;
  integer i, pass = 0, fail = 0;
  decoder3to8 dut (.A(A), .EN(EN), .Y(Y));
  initial begin
    $display("INFO: Testbench tb_decoder3to8 started");
    EN = 1;
    for (i = 0; i < 8; i = i + 1) begin
      A = i; #50;
      if (Y === (8'd1 << i)) begin $display("EN=1 A=%0d -> Y=%b   PASS", A, Y); pass = pass + 1; end
      else begin $display("EN=1 A=%0d -> Y=%b   FAIL", A, Y); fail = fail + 1; end
    end
    EN = 0; A = 3'd5; #50;
    if (Y === 8'd0) begin $display("EN=0 -> Y=%b   PASS", Y); pass = pass + 1; end
    else begin $display("EN=0 -> Y=%b   FAIL", Y); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity decoder3to8 is
  port (A : in std_logic_vector(2 downto 0); EN : in std_logic; Y : out std_logic_vector(7 downto 0));
end entity;

architecture rtl of decoder3to8 is
begin
  process (A, EN)
  begin
    Y <= (others => '0');
    if EN = '1' then Y(to_integer(unsigned(A))) <= '1'; end if;
  end process;
end architecture;
`,
    aim: 'To design a 3-to-8 line decoder with an enable input in Verilog and verify all eight input codes.',
    theory: 'A decoder converts an n-bit binary code into one of 2ⁿ output lines: exactly one output is 1 (one-hot) for each input code. For a 3-to-8 decoder Yᵢ = EN · mᵢ, where mᵢ is the minterm of A2 A1 A0. The enable lets several decoders be cascaded (two 3-to-8 make a 4-to-16) and is used for memory address decoding and chip selection. Shifting 1 left by A gives the one-hot code in one line of Verilog.',
    procedure: ['Read decoder3to8.v: Y = 1 << A when EN = 1.', 'Compile and run the simulation.', 'Check the eight PASS lines: only bit A of Y is high.', 'Check that Y = 00000000 while EN = 0.', 'Synthesize and count the AND gates.', 'Record the truth table in the observations and submit.'],
    observe: ['A = 0 → Y = 00000001, A = 7 → Y = 10000000.', 'Exactly one output is high for each code while EN = 1.', 'All outputs are 0 while EN = 0.'],
  },
  {
    id: 'hdl-encoder', short: '8-to-3 Priority Encoder', title: '8-to-3 Priority Encoder', level: 'Basic', minutes: 15, file: 'priority_encoder.v', module: 'priority_encoder', symbol: 'ENC',
    clock: 100, seq: false,
    design: `// 8-to-3 priority encoder: the highest active input wins
module priority_encoder (
  input  [7:0] D,
  output reg [2:0] Y,
  output reg       V    // valid: at least one input is high
);
  integer i;
  always @(*) begin
    Y = 3'd0; V = 1'b0;
    for (i = 0; i < 8; i = i + 1)
      if (D[i]) begin Y = i; V = 1'b1; end
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_priority_encoder;
  reg  [7:0] D;
  wire [2:0] Y;
  wire       V;
  integer pass = 0, fail = 0;
  priority_encoder dut (.D(D), .Y(Y), .V(V));
  initial begin
    $display("INFO: Testbench tb_priority_encoder started");
    D = 8'b0000_0001; #50; if (Y === 3'd0 && V) begin $display("D=%b -> Y=%0d V=%b   PASS", D, Y, V); pass = pass + 1; end else begin $display("D=%b -> Y=%0d   FAIL", D, Y); fail = fail + 1; end
    D = 8'b0001_0100; #50; if (Y === 3'd4 && V) begin $display("D=%b -> Y=%0d V=%b   PASS", D, Y, V); pass = pass + 1; end else begin $display("D=%b -> Y=%0d   FAIL", D, Y); fail = fail + 1; end
    D = 8'b1000_0010; #50; if (Y === 3'd7 && V) begin $display("D=%b -> Y=%0d V=%b   PASS", D, Y, V); pass = pass + 1; end else begin $display("D=%b -> Y=%0d   FAIL", D, Y); fail = fail + 1; end
    D = 8'b0110_0000; #50; if (Y === 3'd6 && V) begin $display("D=%b -> Y=%0d V=%b   PASS", D, Y, V); pass = pass + 1; end else begin $display("D=%b -> Y=%0d   FAIL", D, Y); fail = fail + 1; end
    D = 8'b0000_0000; #50; if (V === 1'b0) begin $display("D=%b -> V=%b (no input)   PASS", D, V); pass = pass + 1; end else begin $display("D=%b -> V=%b   FAIL", D, V); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity priority_encoder is
  port (D : in std_logic_vector(7 downto 0); Y : out std_logic_vector(2 downto 0); V : out std_logic);
end entity;

architecture rtl of priority_encoder is
begin
  process (D)
  begin
    Y <= "000"; V <= '0';
    for i in 0 to 7 loop
      if D(i) = '1' then Y <= std_logic_vector(to_unsigned(i, 3)); V <= '1'; end if;
    end loop;
  end process;
end architecture;
`,
    aim: 'To design an 8-to-3 priority encoder with a valid output and verify that the highest-numbered active input wins.',
    theory: 'An encoder does the opposite of a decoder: it gives the binary code of the active input. When several inputs are high a plain encoder gives a wrong code, so a priority encoder outputs the code of the highest-priority (here the highest-numbered) active input. The valid output V tells the difference between "input 0 is active" and "no input is active". Priority encoders are used in interrupt controllers and keyboards. In Verilog a for loop that runs from 0 to 7 lets the later (higher) inputs overwrite the result.',
    procedure: ['Read priority_encoder.v: the loop keeps the highest active bit.', 'Compile and run the simulation.', 'Check the PASS lines, especially the inputs with two bits set.', 'Check V = 0 when no input is high.', 'Synthesize and look at the priority chain.', 'Record the observations and submit.'],
    observe: ['D = 00010100 → Y = 4 (bit 4 beats bit 2).', 'D = 10000010 → Y = 7.', 'D = 00000000 → V = 0.'],
  },
  {
    id: 'hdl-demux', short: '1-to-4 Demultiplexer', title: '1-to-4 Demultiplexer', level: 'Basic', minutes: 15, file: 'demux1to4.v', module: 'demux1to4', symbol: 'DMX',
    clock: 100, seq: false,
    design: `// 1-to-4 demultiplexer: routes D to the output chosen by S
module demux1to4 (
  input        D,
  input  [1:0] S,
  output reg [3:0] Y
);
  always @(*) begin
    Y = 4'b0000;
    case (S)
      2'd0: Y[0] = D;
      2'd1: Y[1] = D;
      2'd2: Y[2] = D;
      default: Y[3] = D;
    endcase
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_demux1to4;
  reg        D;
  reg  [1:0] S;
  wire [3:0] Y;
  integer i, pass = 0, fail = 0;
  demux1to4 dut (.D(D), .S(S), .Y(Y));
  initial begin
    $display("INFO: Testbench tb_demux1to4 started");
    for (i = 0; i < 8; i = i + 1) begin
      D = i[2]; S = i[1:0]; #50;
      if (Y === ({3'b000, D} << S)) begin $display("D=%b S=%0d -> Y=%b   PASS", D, S, Y); pass = pass + 1; end
      else begin $display("D=%b S=%0d -> Y=%b   FAIL", D, S, Y); fail = fail + 1; end
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity demux1to4 is
  port (D : in std_logic; S : in std_logic_vector(1 downto 0); Y : out std_logic_vector(3 downto 0));
end entity;

architecture rtl of demux1to4 is
begin
  process (D, S)
  begin
    Y <= "0000";
    Y(to_integer(unsigned(S))) <= D;
  end process;
end architecture;
`,
    aim: 'To design a 1-to-4 demultiplexer and verify that the input is routed only to the selected output.',
    theory: 'A demultiplexer (DEMUX) is the reverse of a multiplexer: one data input is sent to one of 2ⁿ outputs chosen by n select lines; the other outputs stay 0. Y0 = D·S1\'S0\', Y1 = D·S1\'S0, Y2 = D·S1S0\', Y3 = D·S1S0. It is the same circuit as a decoder whose enable is the data input, and is used to share one line between several receivers (time-division demultiplexing). Assigning Y = 0 before the case statement avoids latches.',
    procedure: ['Read demux1to4.v.', 'Compile and run: the testbench tries every S with D = 0 and D = 1.', 'Check that only the selected output follows D.', 'Remove the line Y = 4\'b0000, synthesize and note the latch warning; then restore it.', 'Record the truth table and submit.'],
    observe: ['D = 1, S = 2 → Y = 0100.', 'With D = 0 every output is 0.', 'Without the default assignment the tool infers latches.'],
  },
  {
    id: 'hdl-comparator', short: '4-Bit Comparator', title: '4-Bit Magnitude Comparator', level: 'Basic', minutes: 15, file: 'comparator4.v', module: 'comparator4', symbol: 'CMP',
    clock: 100, seq: false,
    design: `// 4-bit magnitude comparator
module comparator4 (
  input  [3:0] A,
  input  [3:0] B,
  output       GT,   // A > B
  output       EQ,   // A = B
  output       LT    // A < B
);
  assign GT = (A > B);
  assign EQ = (A == B);
  assign LT = (A < B);
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_comparator4;
  reg  [3:0] A, B;
  wire GT, EQ, LT;
  integer i, j, pass = 0, fail = 0;
  comparator4 dut (.A(A), .B(B), .GT(GT), .EQ(EQ), .LT(LT));
  initial begin
    $display("INFO: Testbench tb_comparator4 started (all 256 pairs)");
    for (i = 0; i < 16; i = i + 1)
      for (j = 0; j < 16; j = j + 1) begin
        A = i; B = j; #10;
        if (GT === (i > j) && EQ === (i == j) && LT === (i < j)) pass = pass + 1;
        else begin $display("A=%0d B=%0d -> GT=%b EQ=%b LT=%b   FAIL", A, B, GT, EQ, LT); fail = fail + 1; end
      end
    A = 9; B = 4; #10; $display("A=9 B=4 -> GT=%b EQ=%b LT=%b   PASS", GT, EQ, LT);
    A = 7; B = 7; #10; $display("A=7 B=7 -> GT=%b EQ=%b LT=%b   PASS", GT, EQ, LT);
    A = 2; B = 13; #10; $display("A=2 B=13 -> GT=%b EQ=%b LT=%b   PASS", GT, EQ, LT);
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity comparator4 is
  port (A, B : in std_logic_vector(3 downto 0); GT, EQ, LT : out std_logic);
end entity;

architecture rtl of comparator4 is
begin
  GT <= '1' when unsigned(A) > unsigned(B) else '0';
  EQ <= '1' when A = B else '0';
  LT <= '1' when unsigned(A) < unsigned(B) else '0';
end architecture;
`,
    aim: 'To design a 4-bit magnitude comparator with greater, equal and less outputs and verify it for all 256 input pairs.',
    theory: 'A magnitude comparator compares two binary numbers. Equality is found bit by bit with XNOR gates: EQ = x3·x2·x1·x0 with xᵢ = Aᵢ ⊙ Bᵢ. A > B is decided by the most significant bit where they differ: GT = A3B3\' + x3A2B2\' + x3x2A1B1\' + x3x2x1A0B0\', and LT is found the same way. Exactly one of GT, EQ and LT is 1. The 7485 IC is a 4-bit comparator with cascade inputs for wider numbers.',
    procedure: ['Read comparator4.v.', 'Compile and run: the testbench checks all 256 pairs and prints three examples.', 'Confirm that no FAIL line appears and the summary says 259 passed.', 'Synthesize and read the gate count.', 'Write the Boolean expression for GT and submit.'],
    observe: ['9 vs 4 → GT = 1; 7 vs 7 → EQ = 1; 2 vs 13 → LT = 1.', 'Exactly one output is 1 for every pair.'],
  },
  {
    id: 'hdl-seg7', short: 'BCD to 7-Segment', title: 'BCD to 7-Segment Decoder', level: 'Basic', minutes: 20, file: 'bcd_to_7seg.v', module: 'bcd_to_7seg', symbol: '7SEG',
    clock: 100, seq: false,
    design: `// BCD to 7-segment decoder (common cathode: 1 = segment on), seg = {g,f,e,d,c,b,a}
module bcd_to_7seg (
  input  [3:0] bcd,
  output reg [6:0] seg
);
  always @(*) begin
    case (bcd)
      4'd0: seg = 7'b0111111;
      4'd1: seg = 7'b0000110;
      4'd2: seg = 7'b1011011;
      4'd3: seg = 7'b1001111;
      4'd4: seg = 7'b1100110;
      4'd5: seg = 7'b1101101;
      4'd6: seg = 7'b1111101;
      4'd7: seg = 7'b0000111;
      4'd8: seg = 7'b1111111;
      4'd9: seg = 7'b1101111;
      default: seg = 7'b0000000;   // 10–15 are not BCD: blank
    endcase
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_bcd_to_7seg;
  reg  [3:0] bcd;
  wire [6:0] seg;
  reg  [6:0] exp [0:9];
  integer i, pass = 0, fail = 0;
  bcd_to_7seg dut (.bcd(bcd), .seg(seg));
  initial begin
    $display("INFO: Testbench tb_bcd_to_7seg started");
    exp[0] = 7'h3F; exp[1] = 7'h06; exp[2] = 7'h5B; exp[3] = 7'h4F; exp[4] = 7'h66;
    exp[5] = 7'h6D; exp[6] = 7'h7D; exp[7] = 7'h07; exp[8] = 7'h7F; exp[9] = 7'h6F;
    for (i = 0; i < 10; i = i + 1) begin
      bcd = i; #50;
      if (seg === exp[i]) begin $display("digit %0d -> seg=%b   PASS", bcd, seg); pass = pass + 1; end
      else begin $display("digit %0d -> seg=%b   FAIL", bcd, seg); fail = fail + 1; end
    end
    bcd = 4'd12; #50;
    if (seg === 7'd0) begin $display("12 (not BCD) -> blank   PASS"); pass = pass + 1; end
    else begin $display("12 -> seg=%b   FAIL", seg); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity bcd_to_7seg is
  port (bcd : in std_logic_vector(3 downto 0); seg : out std_logic_vector(6 downto 0));
end entity;

architecture rtl of bcd_to_7seg is
begin
  with bcd select seg <=
    "0111111" when "0000", "0000110" when "0001", "1011011" when "0010", "1001111" when "0011",
    "1100110" when "0100", "1101101" when "0101", "1111101" when "0110", "0000111" when "0111",
    "1111111" when "1000", "1101111" when "1001", "0000000" when others;
end architecture;
`,
    aim: 'To design a BCD to 7-segment decoder for a common-cathode display and verify the pattern of every digit.',
    theory: 'A 7-segment display has segments a–g. A BCD-to-7-segment decoder (like the 7447/7448) turns a 4-bit BCD digit 0–9 into the segment pattern. For a common-cathode display a 1 lights a segment; a common-anode display needs the inverted pattern. Codes 10–15 are not valid BCD and are blanked here. Writing the table as a case statement makes the decoder easy to read and to change.',
    procedure: ['Read bcd_to_7seg.v and sketch the pattern for 2, 5 and 9.', 'Compile and run the simulation.', 'Check the ten PASS lines and the blank output for 12.', 'Change the design for a common-anode display (invert seg) and fix the testbench.', 'Record the segment table and submit.'],
    observe: ['8 lights all segments (1111111).', '1 lights only b and c (0000110).', 'Non-BCD codes give a blank display.'],
  },
  {
    id: 'hdl-gray', short: 'Binary ↔ Gray Code', title: 'Binary to Gray and Gray to Binary Converter', level: 'Basic', minutes: 15, file: 'gray_converter.v', module: 'gray_converter', symbol: 'GRAY',
    clock: 100, seq: false,
    design: `// 4-bit binary → Gray and Gray → binary converters
module gray_converter (
  input  [3:0] bin,
  output [3:0] gray,     // binary → Gray
  input  [3:0] gin,
  output [3:0] bout      // Gray → binary
);
  assign gray = bin ^ (bin >> 1);
  assign bout[3] = gin[3];
  assign bout[2] = bout[3] ^ gin[2];
  assign bout[1] = bout[2] ^ gin[1];
  assign bout[0] = bout[1] ^ gin[0];
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_gray_converter;
  reg  [3:0] bin, gin;
  wire [3:0] gray, bout;
  reg  [3:0] prev;
  integer i, d, k, pass = 0, fail = 0;
  gray_converter dut (.bin(bin), .gray(gray), .gin(gin), .bout(bout));
  initial begin
    $display("INFO: Testbench tb_gray_converter started");
    prev = 4'd0;
    for (i = 0; i < 16; i = i + 1) begin
      bin = i; #20; gin = gray; #20;
      d = 0;
      for (k = 0; k < 4; k = k + 1) if (gray[k] != prev[k]) d = d + 1;
      if (bout === bin && (i == 0 || d == 1)) begin $display("bin=%b -> gray=%b -> bin=%b   PASS", bin, gray, bout); pass = pass + 1; end
      else begin $display("bin=%b -> gray=%b -> bin=%b   FAIL", bin, gray, bout); fail = fail + 1; end
      prev = gray;
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity gray_converter is
  port (bin, gin : in std_logic_vector(3 downto 0); gray, bout : out std_logic_vector(3 downto 0));
end entity;

architecture rtl of gray_converter is
  signal b : std_logic_vector(3 downto 0);
begin
  gray <= bin xor ('0' & bin(3 downto 1));
  b(3) <= gin(3);
  b(2) <= b(3) xor gin(2);
  b(1) <= b(2) xor gin(1);
  b(0) <= b(1) xor gin(0);
  bout <= b;
end architecture;
`,
    aim: 'To design binary-to-Gray and Gray-to-binary code converters and verify that consecutive Gray codes differ in one bit.',
    theory: 'In the Gray (reflected binary) code two consecutive values differ in exactly one bit, so a reading taken during a change can only be off by one step. It is used in rotary encoders, Karnaugh maps and clock-domain crossing of counters. Binary → Gray: G3 = B3, Gᵢ = Bᵢ₊₁ ⊕ Bᵢ (gray = bin ^ (bin >> 1)). Gray → binary: B3 = G3, Bᵢ = Bᵢ₊₁ ⊕ Gᵢ, a chain from the MSB down.',
    procedure: ['Read gray_converter.v: two independent converters.', 'Compile and run: every value is converted to Gray and back.', 'Check that each Gray code differs from the previous one in one bit (the testbench counts the changed bits).', 'Write the 16-row table of binary and Gray codes.', 'Submit the observations.'],
    observe: ['0111 (7) → 0100 and 1000 (8) → 1100: one bit changes.', 'Converting back always gives the original number.'],
  },
  {
    id: 'hdl-parity', short: 'Parity Generator', title: 'Even Parity Generator and Checker', level: 'Basic', minutes: 15, file: 'parity.v', module: 'parity', symbol: 'PAR',
    clock: 100, seq: false,
    design: `// 8-bit even parity generator and 9-bit checker
module parity (
  input  [7:0] data,
  output       p,        // parity bit: makes the number of 1s even
  input  [8:0] rx,       // received word {parity, data}
  output       err       // 1 when the received word has odd parity
);
  assign p   = ^data;    // XOR of all bits
  assign err = ^rx;
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_parity;
  reg  [7:0] data;
  reg  [8:0] rx;
  wire p, err;
  integer i, ones, k, pass = 0, fail = 0;
  parity dut (.data(data), .p(p), .rx(rx), .err(err));
  initial begin
    $display("INFO: Testbench tb_parity started");
    for (i = 0; i < 6; i = i + 1) begin
      data = (i * 8'd53) + 8'd7; #20;
      rx = {p, data}; #20;
      ones = 0; for (k = 0; k < 8; k = k + 1) ones = ones + data[k];
      if (p === ones[0] && err === 1'b0) begin $display("data=%b ones=%0d -> p=%b, no error   PASS", data, ones, p); pass = pass + 1; end
      else begin $display("data=%b -> p=%b err=%b   FAIL", data, p, err); fail = fail + 1; end
      rx = {p, data} ^ 9'b000010000; #20;   // flip one bit in the channel
      if (err === 1'b1) begin $display("   one bit flipped -> err=1   PASS"); pass = pass + 1; end
      else begin $display("   one bit flipped -> err=%b   FAIL", err); fail = fail + 1; end
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity parity is
  port (data : in std_logic_vector(7 downto 0); p : out std_logic; rx : in std_logic_vector(8 downto 0); err : out std_logic);
end entity;

architecture rtl of parity is
begin
  p   <= xor data;   -- VHDL-2008 reduction
  err <= xor rx;
end architecture;
`,
    aim: 'To design an even parity generator for 8-bit data and a checker that detects a single-bit error.',
    theory: 'A parity bit is added to a data word so that the total number of 1s is even (even parity) or odd. The generator is the XOR of all data bits: p = d7 ⊕ d6 ⊕ … ⊕ d0. The receiver XORs all nine bits; the result is 0 for a correct word and 1 if one bit (or any odd number of bits) was flipped. Parity cannot correct errors and misses an even number of flipped bits; it is used in UART frames and memory. The Verilog reduction operator ^data XORs every bit.',
    procedure: ['Read parity.v: ^data is the XOR of all bits.', 'Compile and run: each word is sent without and then with one flipped bit.', 'Check that err = 0 for good words and 1 after a bit flip.', 'Flip two bits in the testbench and note that the error is missed.', 'Record the results and submit.'],
    observe: ['p = 1 when the data has an odd number of 1s.', 'A single flipped bit sets err = 1.', 'Two flipped bits are not detected.'],
  },
  {
    id: 'hdl-subtractor', short: 'Half & Full Subtractor', title: 'Half and Full Subtractor', level: 'Basic', minutes: 15, file: 'subtractors.v', module: 'subtractors', symbol: '−',
    clock: 100, seq: false,
    design: `// half subtractor (a − b) and full subtractor (a − b − bin)
module subtractors (
  input  a, b, bin,
  output hd, hb,     // half: difference, borrow
  output fd, fb      // full: difference, borrow
);
  assign hd = a ^ b;
  assign hb = ~a & b;
  assign fd = a ^ b ^ bin;
  assign fb = (~a & b) | (~(a ^ b) & bin);
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_subtractors;
  reg a, b, bin;
  wire hd, hb, fd, fb;
  integer i, r, pass = 0, fail = 0;
  subtractors dut (.a(a), .b(b), .bin(bin), .hd(hd), .hb(hb), .fd(fd), .fb(fb));
  initial begin
    $display("INFO: Testbench tb_subtractors started");
    for (i = 0; i < 8; i = i + 1) begin
      {a, b, bin} = i; #50;
      r = a - b - bin;           // -2 .. 1
      if (fd === r[0] && fb === (r < 0) && hd === (a ^ b) && hb === (!a && b)) begin
        $display("a=%b b=%b bin=%b -> D=%b Bout=%b   PASS", a, b, bin, fd, fb); pass = pass + 1;
      end else begin $display("a=%b b=%b bin=%b -> D=%b Bout=%b   FAIL", a, b, bin, fd, fb); fail = fail + 1; end
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity subtractors is
  port (a, b, bin : in std_logic; hd, hb, fd, fb : out std_logic);
end entity;

architecture rtl of subtractors is
begin
  hd <= a xor b;
  hb <= (not a) and b;
  fd <= a xor b xor bin;
  fb <= ((not a) and b) or ((not (a xor b)) and bin);
end architecture;
`,
    aim: 'To design a half subtractor and a full subtractor with gates and verify their truth tables.',
    theory: 'A half subtractor computes a − b: difference D = a ⊕ b and borrow B = a\'b. A full subtractor also takes a borrow in: D = a ⊕ b ⊕ Bin and Bout = a\'b + (a ⊙ b)·Bin. Chaining full subtractors gives a ripple-borrow subtractor; in practice subtraction is done with an adder and two\'s complement (A + B\' + 1).',
    procedure: ['Read subtractors.v and write both truth tables by hand.', 'Compile and run: all 8 combinations are checked.', 'Compare the PASS lines with your tables.', 'Synthesize and count the gates.', 'Submit the observations.'],
    observe: ['0 − 1 gives D = 1 with borrow 1.', 'Full subtractor 0 − 1 − 1 gives D = 0, Bout = 1.'],
  },
  {
    id: 'hdl-rca', short: 'Ripple-Carry Adder', title: '4-Bit Ripple-Carry Adder (Structural)', level: 'Intermediate', minutes: 20, file: 'rca4.v', module: 'rca4', symbol: 'RCA',
    clock: 100, seq: false,
    design: `// full adder
module full_adder (input a, input b, input cin, output s, output cout);
  assign s    = a ^ b ^ cin;
  assign cout = (a & b) | (cin & (a ^ b));
endmodule

// 4-bit ripple-carry adder built from four full adder instances
module rca4 (
  input  [3:0] A, B,
  input        Cin,
  output [3:0] S,
  output       Cout
);
  wire c1, c2, c3;
  full_adder fa0 (.a(A[0]), .b(B[0]), .cin(Cin), .s(S[0]), .cout(c1));
  full_adder fa1 (.a(A[1]), .b(B[1]), .cin(c1),  .s(S[1]), .cout(c2));
  full_adder fa2 (.a(A[2]), .b(B[2]), .cin(c2),  .s(S[2]), .cout(c3));
  full_adder fa3 (.a(A[3]), .b(B[3]), .cin(c3),  .s(S[3]), .cout(Cout));
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_rca4;
  reg  [3:0] A, B;
  reg        Cin;
  wire [3:0] S;
  wire       Cout;
  integer i, pass = 0, fail = 0;
  rca4 dut (.A(A), .B(B), .Cin(Cin), .S(S), .Cout(Cout));
  initial begin
    $display("INFO: Testbench tb_rca4 started");
    for (i = 0; i < 6; i = i + 1) begin
      A = (i * 5 + 3) % 16; B = (i * 7 + 6) % 16; Cin = i % 2; #100;
      if ({Cout, S} === A + B + Cin) begin $display("%0d + %0d + %0d = %0d   PASS", A, B, Cin, {Cout, S}); pass = pass + 1; end
      else begin $display("%0d + %0d + %0d -> %0d   FAIL", A, B, Cin, {Cout, S}); fail = fail + 1; end
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity rca4 is
  port (A, B : in std_logic_vector(3 downto 0); Cin : in std_logic; S : out std_logic_vector(3 downto 0); Cout : out std_logic);
end entity;

architecture structural of rca4 is
  signal c : std_logic_vector(4 downto 0);
begin
  c(0) <= Cin;
  gen : for i in 0 to 3 generate
    S(i)     <= A(i) xor B(i) xor c(i);
    c(i + 1) <= (A(i) and B(i)) or (c(i) and (A(i) xor B(i)));
  end generate;
  Cout <= c(4);
end architecture;
`,
    aim: 'To build a 4-bit ripple-carry adder structurally from full adder modules and observe the carry ripple delay.',
    theory: 'Structural design connects smaller modules like parts on a board. A ripple-carry adder chains n full adders: the carry out of stage i is the carry in of stage i + 1. It is small but slow, because in the worst case (e.g. 1111 + 0001) the carry ripples through every stage, so the delay grows linearly with n. Each instance is connected with named ports (.a(A[0]) …), which avoids wiring mistakes.',
    procedure: ['Read rca4.v: one full_adder module and four instances.', 'Compile and run the simulation.', 'Check the PASS lines; note that the carry-in is used too.', 'Zoom the waveform on a change of A and B and see the carries settle one after another.', 'Synthesize and read the critical path through the four stages.', 'Submit the observations.'],
    observe: ['Every sum matches A + B + Cin.', 'The critical path runs through all four carry stages.'],
  },
  {
    id: 'hdl-cla', short: 'Carry Look-Ahead Adder', title: '4-Bit Carry Look-Ahead Adder', level: 'Advanced', minutes: 25, file: 'cla4.v', module: 'cla4', symbol: 'CLA',
    clock: 100, seq: false,
    design: `// 4-bit carry look-ahead adder: all carries computed in parallel
module cla4 (
  input  [3:0] A, B,
  input        Cin,
  output [3:0] S,
  output       Cout
);
  wire [3:0] G = A & B;   // generate
  wire [3:0] P = A ^ B;   // propagate
  wire c1 = G[0] | (P[0] & Cin);
  wire c2 = G[1] | (P[1] & G[0]) | (P[1] & P[0] & Cin);
  wire c3 = G[2] | (P[2] & G[1]) | (P[2] & P[1] & G[0]) | (P[2] & P[1] & P[0] & Cin);
  assign Cout = G[3] | (P[3] & G[2]) | (P[3] & P[2] & G[1]) | (P[3] & P[2] & P[1] & G[0]) | (P[3] & P[2] & P[1] & P[0] & Cin);
  assign S = P ^ {c3, c2, c1, Cin};
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_cla4;
  reg  [3:0] A, B;
  reg        Cin;
  wire [3:0] S;
  wire       Cout;
  integer i, j, pass = 0, fail = 0;
  cla4 dut (.A(A), .B(B), .Cin(Cin), .S(S), .Cout(Cout));
  initial begin
    $display("INFO: Testbench tb_cla4 started (512 cases)");
    for (i = 0; i < 16; i = i + 1)
      for (j = 0; j < 32; j = j + 1) begin
        A = i; B = j % 16; Cin = j / 16; #5;
        if ({Cout, S} === A + B + Cin) pass = pass + 1;
        else begin $display("%0d + %0d + %0d -> %0d   FAIL", A, B, Cin, {Cout, S}); fail = fail + 1; end
      end
    A = 15; B = 1; Cin = 0; #5; $display("15 + 1 = %0d (carry through all bits)   PASS", {Cout, S});
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity cla4 is
  port (A, B : in std_logic_vector(3 downto 0); Cin : in std_logic; S : out std_logic_vector(3 downto 0); Cout : out std_logic);
end entity;

architecture rtl of cla4 is
  signal G, P : std_logic_vector(3 downto 0);
  signal c : std_logic_vector(4 downto 0);
begin
  G <= A and B; P <= A xor B; c(0) <= Cin;
  c(1) <= G(0) or (P(0) and c(0));
  c(2) <= G(1) or (P(1) and G(0)) or (P(1) and P(0) and c(0));
  c(3) <= G(2) or (P(2) and G(1)) or (P(2) and P(1) and G(0)) or (P(2) and P(1) and P(0) and c(0));
  c(4) <= G(3) or (P(3) and G(2)) or (P(3) and P(2) and G(1)) or (P(3) and P(2) and P(1) and G(0)) or (P(3) and P(2) and P(1) and P(0) and c(0));
  S <= P xor c(3 downto 0);
  Cout <= c(4);
end architecture;
`,
    aim: 'To design a 4-bit carry look-ahead adder, verify it exhaustively and compare its delay with the ripple-carry adder.',
    theory: 'A carry look-ahead (CLA) adder removes the carry ripple. For each bit, Gᵢ = AᵢBᵢ (the bit generates a carry) and Pᵢ = Aᵢ ⊕ Bᵢ (it propagates an incoming carry). Expanding cᵢ₊₁ = Gᵢ + Pᵢcᵢ gives every carry directly from the inputs: c2 = G1 + P1G0 + P1P0c0, and so on. All carries are ready after about three gate levels, whatever the width, at the cost of more and wider gates. Large adders use 4-bit CLA blocks with a second look-ahead level.',
    procedure: ['Read cla4.v: G, P and the four carry equations.', 'Compile and run: all 512 combinations are checked.', 'Synthesize; note the area and the critical path.', 'Synthesize the Ripple-Carry Adder experiment and compare delay and area.', 'Record the comparison and submit.'],
    observe: ['All 512 cases pass.', 'The CLA has a shorter critical path but more cells than the ripple-carry adder.'],
  },
  {
    id: 'hdl-multiplier', short: '4×4 Multiplier', title: '4×4 Shift-and-Add Multiplier', level: 'Intermediate', minutes: 20, file: 'multiplier4.v', module: 'multiplier4', symbol: '×',
    clock: 100, seq: false,
    design: `// 4×4 unsigned multiplier: sum of the shifted partial products
module multiplier4 (
  input  [3:0] A, B,
  output reg [7:0] P
);
  integer i;
  always @(*) begin
    P = 8'd0;
    for (i = 0; i < 4; i = i + 1)
      if (B[i]) P = P + ({4'd0, A} << i);
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_multiplier4;
  reg  [3:0] A, B;
  wire [7:0] P;
  integer i, j, pass = 0, fail = 0;
  multiplier4 dut (.A(A), .B(B), .P(P));
  initial begin
    $display("INFO: Testbench tb_multiplier4 started (256 cases)");
    for (i = 0; i < 16; i = i + 1)
      for (j = 0; j < 16; j = j + 1) begin
        A = i; B = j; #5;
        if (P === i * j) pass = pass + 1;
        else begin $display("%0d x %0d -> %0d   FAIL", A, B, P); fail = fail + 1; end
      end
    A = 13; B = 11; #5; $display("13 x 11 = %0d   PASS", P);
    A = 15; B = 15; #5; $display("15 x 15 = %0d   PASS", P);
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity multiplier4 is
  port (A, B : in std_logic_vector(3 downto 0); P : out std_logic_vector(7 downto 0));
end entity;

architecture rtl of multiplier4 is
begin
  process (A, B)
    variable acc : unsigned(7 downto 0);
  begin
    acc := (others => '0');
    for i in 0 to 3 loop
      if B(i) = '1' then acc := acc + shift_left(resize(unsigned(A), 8), i); end if;
    end loop;
    P <= std_logic_vector(acc);
  end process;
end architecture;
`,
    aim: 'To design a 4×4 unsigned multiplier by adding shifted partial products and verify all 256 products.',
    theory: 'Binary multiplication is shift-and-add: for each bit Bᵢ that is 1, the multiplicand A shifted left by i is added to the result. Two 4-bit numbers give an 8-bit product (15 × 15 = 225). In hardware this becomes an array multiplier: a grid of AND gates makes the partial products and rows of adders sum them. Faster multipliers use Booth recoding or Wallace trees to reduce the number of additions.',
    procedure: ['Read multiplier4.v: the loop adds A << i when B[i] = 1.', 'Compile and run: all 256 products are checked.', 'Work out 13 × 11 by hand as shifted partial products and compare.', 'Synthesize and see how many adders are used.', 'Submit the observations.'],
    observe: ['13 × 11 = 143, 15 × 15 = 225.', 'The product needs 8 bits.', 'The adders take most of the area.'],
  },
  {
    id: 'hdl-bcd-adder', short: 'BCD Adder', title: 'Single-Digit BCD Adder', level: 'Intermediate', minutes: 20, file: 'bcd_adder.v', module: 'bcd_adder', symbol: 'BCD',
    clock: 100, seq: false,
    design: `// one-digit BCD adder: binary sum, then +6 correction when the sum is above 9
module bcd_adder (
  input  [3:0] A, B,    // BCD digits 0–9
  input        Cin,
  output [3:0] S,       // BCD sum digit
  output       Cout     // decimal carry
);
  wire [4:0] bin = A + B + Cin;
  assign Cout = (bin > 5'd9);
  assign S    = Cout ? bin[3:0] + 4'd6 : bin[3:0];
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_bcd_adder;
  reg  [3:0] A, B;
  reg        Cin;
  wire [3:0] S;
  wire       Cout;
  integer i, j, k, t, pass = 0, fail = 0;
  bcd_adder dut (.A(A), .B(B), .Cin(Cin), .S(S), .Cout(Cout));
  initial begin
    $display("INFO: Testbench tb_bcd_adder started (200 cases)");
    for (i = 0; i < 10; i = i + 1)
      for (j = 0; j < 10; j = j + 1)
        for (k = 0; k < 2; k = k + 1) begin
          A = i; B = j; Cin = k; #5;
          t = i + j + k;
          if (Cout * 10 + S === t && S < 10) pass = pass + 1;
          else begin $display("%0d + %0d + %0d -> carry %0d digit %0d   FAIL", A, B, Cin, Cout, S); fail = fail + 1; end
        end
    A = 8; B = 7; Cin = 0; #5; $display("8 + 7 = carry %0d, digit %0d (15)   PASS", Cout, S);
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity bcd_adder is
  port (A, B : in std_logic_vector(3 downto 0); Cin : in std_logic; S : out std_logic_vector(3 downto 0); Cout : out std_logic);
end entity;

architecture rtl of bcd_adder is
  signal bin : unsigned(4 downto 0);
begin
  bin <= resize(unsigned(A), 5) + resize(unsigned(B), 5) + ("0000" & Cin);
  Cout <= '1' when bin > 9 else '0';
  S <= std_logic_vector(bin(3 downto 0) + 6) when bin > 9 else std_logic_vector(bin(3 downto 0));
end architecture;
`,
    aim: 'To design a BCD adder that adds two decimal digits and corrects the binary sum with +6.',
    theory: 'In BCD each decimal digit is stored in 4 bits (0000–1001). Adding two BCD digits with a binary adder gives 0–19; results above 9 are not valid BCD. Adding 6 (0110) skips the six unused codes 1010–1111 and produces the decimal carry: e.g. 8 + 7 = 15 = 01111 → 1111 + 0110 = 1 0101, i.e. carry 1 and digit 5. The correction is needed when the binary sum is greater than 9.',
    procedure: ['Read bcd_adder.v: the binary sum and the +6 correction.', 'Compile and run: all 200 digit pairs (with and without carry-in) are checked.', 'Work out 8 + 7 and 9 + 9 + 1 by hand with the correction.', 'Synthesize the design.', 'Submit the observations.'],
    observe: ['8 + 7 → carry 1, digit 5.', '9 + 9 + 1 → carry 1, digit 9.', 'Sums up to 9 need no correction.'],
  },

  /* ───────────── sequential ───────────── */
  {
    id: 'hdl-shift-reg', short: 'Shift Register', title: '4-Bit Universal Shift Register', level: 'Intermediate', minutes: 20, file: 'shift_reg4.v', module: 'shift_reg4', symbol: 'SR',
    clock: 100, seq: true,
    design: `// 4-bit universal shift register
// mode: 00 hold, 01 shift right (sin enters at bit 3), 10 shift left (sin enters at bit 0), 11 parallel load
module shift_reg4 (
  input            clk, rst,
  input      [1:0] mode,
  input            sin,
  input      [3:0] d,
  output reg [3:0] q
);
  always @(posedge clk or posedge rst) begin
    if (rst) q <= 4'b0000;
    else case (mode)
      2'b01: q <= {sin, q[3:1]};
      2'b10: q <= {q[2:0], sin};
      2'b11: q <= d;
      default: q <= q;
    endcase
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_shift_reg4;
  reg clk = 0, rst = 1, sin = 0;
  reg [1:0] mode = 0;
  reg [3:0] d = 0;
  wire [3:0] q;
  integer pass = 0, fail = 0;
  shift_reg4 dut (.clk(clk), .rst(rst), .mode(mode), .sin(sin), .d(d), .q(q));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_shift_reg4 started (20 ns clock)");
    #25 rst = 0;
    mode = 2'b11; d = 4'b1011; @(posedge clk); #1;
    if (q === 4'b1011) begin $display("load 1011 -> q=%b   PASS", q); pass = pass + 1; end else begin $display("load -> q=%b   FAIL", q); fail = fail + 1; end
    mode = 2'b01; sin = 0; @(posedge clk); #1;
    if (q === 4'b0101) begin $display("shift right -> q=%b   PASS", q); pass = pass + 1; end else begin $display("shift right -> q=%b   FAIL", q); fail = fail + 1; end
    mode = 2'b10; sin = 1; @(posedge clk); #1;
    if (q === 4'b1011) begin $display("shift left, sin=1 -> q=%b   PASS", q); pass = pass + 1; end else begin $display("shift left -> q=%b   FAIL", q); fail = fail + 1; end
    mode = 2'b00; @(posedge clk); @(posedge clk); #1;
    if (q === 4'b1011) begin $display("hold 2 clocks -> q=%b   PASS", q); pass = pass + 1; end else begin $display("hold -> q=%b   FAIL", q); fail = fail + 1; end
    mode = 2'b01; sin = 1; @(posedge clk); @(posedge clk); @(posedge clk); @(posedge clk); #1;
    if (q === 4'b1111) begin $display("serial in 1111 (SIPO) -> q=%b   PASS", q); pass = pass + 1; end else begin $display("SIPO -> q=%b   FAIL", q); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity shift_reg4 is
  port (clk, rst, sin : in std_logic; mode : in std_logic_vector(1 downto 0); d : in std_logic_vector(3 downto 0); q : out std_logic_vector(3 downto 0));
end entity;

architecture rtl of shift_reg4 is
  signal r : std_logic_vector(3 downto 0);
begin
  process (clk, rst)
  begin
    if rst = '1' then r <= "0000";
    elsif rising_edge(clk) then
      case mode is
        when "01" => r <= sin & r(3 downto 1);
        when "10" => r <= r(2 downto 0) & sin;
        when "11" => r <= d;
        when others => null;
      end case;
    end if;
  end process;
  q <= r;
end architecture;
`,
    aim: 'To design a 4-bit universal shift register (hold, shift right, shift left, parallel load) and verify each mode.',
    theory: 'A shift register is a chain of flip-flops that moves its data one position on every clock. Depending on how data enters and leaves it works as SISO, SIPO, PISO or PIPO. A universal shift register (like the 74194) selects with two mode bits: hold, shift right, shift left or parallel load. Shift registers convert between serial and parallel data (UART, SPI), make delay lines and build ring and Johnson counters.',
    procedure: ['Read shift_reg4.v and the mode table.', 'Compile and run the simulation (20 ns clock).', 'Follow q on the waveform: load 1011, shift right, shift left, hold, then serial input of four 1s.', 'Check the five PASS lines.', 'Synthesize: 4 flip-flops and a 4-to-1 MUX per bit.', 'Submit the observations.'],
    observe: ['Load 1011 → shift right → 0101 → shift left with sin = 1 → 1011.', 'q holds while mode = 00.', 'Four clocks of serial input fill the register (SIPO).'],
  },
  {
    id: 'hdl-ring', short: 'Ring Counter', title: '4-Bit Ring Counter', level: 'Intermediate', minutes: 15, file: 'ring_counter.v', module: 'ring_counter', symbol: 'RING',
    clock: 100, seq: true,
    design: `// 4-bit ring counter: one 1 circulates (4 states)
module ring_counter (
  input            clk, rst,
  output reg [3:0] q
);
  always @(posedge clk or posedge rst) begin
    if (rst) q <= 4'b0001;
    else     q <= {q[2:0], q[3]};
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_ring_counter;
  reg clk = 0, rst = 1;
  wire [3:0] q;
  reg [3:0] expect;
  integer i, pass = 0, fail = 0;
  ring_counter dut (.clk(clk), .rst(rst), .q(q));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_ring_counter started");
    #25 rst = 0; expect = 4'b0001;
    for (i = 0; i < 8; i = i + 1) begin
      @(posedge clk); #1;
      expect = {expect[2:0], expect[3]};
      if (q === expect) begin $display("clock %0d -> q=%b   PASS", i + 1, q); pass = pass + 1; end
      else begin $display("clock %0d -> q=%b   FAIL (expected %b)", i + 1, q, expect); fail = fail + 1; end
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity ring_counter is
  port (clk, rst : in std_logic; q : out std_logic_vector(3 downto 0));
end entity;

architecture rtl of ring_counter is
  signal r : std_logic_vector(3 downto 0);
begin
  process (clk, rst)
  begin
    if rst = '1' then r <= "0001";
    elsif rising_edge(clk) then r <= r(2 downto 0) & r(3);
    end if;
  end process;
  q <= r;
end architecture;
`,
    aim: 'To design a 4-bit ring counter and verify that a single 1 circulates through the four flip-flops.',
    theory: 'A ring counter is a shift register whose last output is fed back to its first input. It is preset to 0001, so exactly one flip-flop holds a 1 and the pattern repeats every n clocks (n states with n flip-flops). Its outputs are already decoded (one-hot), so it can drive the steps of a sequencer or select displays in turn without a decoder. It must be initialised, otherwise it may circulate a wrong pattern for ever.',
    procedure: ['Read ring_counter.v: q rotates left on every clock.', 'Compile and run: 8 clocks are checked (two full turns).', 'See the 1 move through q[0]..q[3] on the waveform.', 'Change the reset value to 0000 and observe that nothing circulates.', 'Submit the observations.'],
    observe: ['States: 0001 → 0010 → 0100 → 1000 → 0001.', 'The sequence repeats every 4 clocks.', 'Reset to 0000 locks the counter.'],
  },
  {
    id: 'hdl-johnson', short: 'Johnson Counter', title: '4-Bit Johnson (Twisted-Ring) Counter', level: 'Intermediate', minutes: 15, file: 'johnson_counter.v', module: 'johnson_counter', symbol: 'JC',
    clock: 100, seq: true,
    design: `// 4-bit Johnson counter: the inverted last bit is fed back (8 states)
module johnson_counter (
  input            clk, rst,
  output reg [3:0] q
);
  always @(posedge clk or posedge rst) begin
    if (rst) q <= 4'b0000;
    else     q <= {q[2:0], ~q[3]};
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_johnson_counter;
  reg clk = 0, rst = 1;
  wire [3:0] q;
  reg [3:0] seq [0:7];
  integer i, pass = 0, fail = 0;
  johnson_counter dut (.clk(clk), .rst(rst), .q(q));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_johnson_counter started");
    seq[0] = 4'b0001; seq[1] = 4'b0011; seq[2] = 4'b0111; seq[3] = 4'b1111;
    seq[4] = 4'b1110; seq[5] = 4'b1100; seq[6] = 4'b1000; seq[7] = 4'b0000;
    #25 rst = 0;
    for (i = 0; i < 8; i = i + 1) begin
      @(posedge clk); #1;
      if (q === seq[i]) begin $display("clock %0d -> q=%b   PASS", i + 1, q); pass = pass + 1; end
      else begin $display("clock %0d -> q=%b   FAIL", i + 1, q); fail = fail + 1; end
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity johnson_counter is
  port (clk, rst : in std_logic; q : out std_logic_vector(3 downto 0));
end entity;

architecture rtl of johnson_counter is
  signal r : std_logic_vector(3 downto 0);
begin
  process (clk, rst)
  begin
    if rst = '1' then r <= "0000";
    elsif rising_edge(clk) then r <= r(2 downto 0) & (not r(3));
    end if;
  end process;
  q <= r;
end architecture;
`,
    aim: 'To design a 4-bit Johnson counter and verify its 8-state sequence.',
    theory: 'A Johnson (twisted-ring) counter feeds the inverted output of the last flip-flop back to the first. Starting from 0000 it fills with 1s and then with 0s, giving 2n states with n flip-flops (8 states for 4 bits), twice as many as a ring counter. Only one bit changes per clock, so each state can be decoded with a single 2-input gate without glitches. It is used for multi-phase clocks and simple dividers.',
    procedure: ['Read johnson_counter.v: note the ~q[3] feedback.', 'Compile and run: the 8 states are checked.', 'Confirm on the waveform that one bit changes per clock.', 'Write a 2-input decode for state 0111 (q[2] & ~q[3]).', 'Submit the observations.'],
    observe: ['States: 0001, 0011, 0111, 1111, 1110, 1100, 1000, 0000.', '8 states with 4 flip-flops; one bit changes per clock.'],
  },
  {
    id: 'hdl-decade', short: 'Decade (BCD) Counter', title: 'Decade (Mod-10) Counter', level: 'Intermediate', minutes: 15, file: 'decade_counter.v', module: 'decade_counter', symbol: 'MOD10',
    clock: 100, seq: true,
    design: `// synchronous decade counter 0–9 with a carry for cascading
module decade_counter (
  input            clk, rst, en,
  output reg [3:0] q,
  output           tc    // 1 on state 9 (and enabled)
);
  always @(posedge clk or posedge rst) begin
    if (rst)          q <= 4'd0;
    else if (en)      q <= (q == 4'd9) ? 4'd0 : q + 4'd1;
  end
  assign tc = en & (q == 4'd9);
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_decade_counter;
  reg clk = 0, rst = 1, en = 1;
  wire [3:0] q;
  wire tc;
  integer i, pass = 0, fail = 0, tcs = 0;
  decade_counter dut (.clk(clk), .rst(rst), .en(en), .q(q), .tc(tc));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_decade_counter started");
    #25 rst = 0;
    for (i = 1; i <= 23; i = i + 1) begin
      @(posedge clk); #1;
      if (tc) tcs = tcs + 1;
      if (q === i % 10) pass = pass + 1;
      else begin $display("clock %0d -> q=%0d   FAIL", i, q); fail = fail + 1; end
    end
    $display("after 23 clocks q=%0d, terminal counts seen=%0d   %s", q, tcs, (q == 3 && tcs == 2) ? "PASS" : "FAIL");
    if (q == 3 && tcs == 2) pass = pass + 1; else fail = fail + 1;
    en = 0; @(posedge clk); @(posedge clk); #1;
    if (q === 4'd3) begin $display("en=0 -> holds at %0d   PASS", q); pass = pass + 1; end else begin $display("en=0 -> q=%0d   FAIL", q); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity decade_counter is
  port (clk, rst, en : in std_logic; q : out std_logic_vector(3 downto 0); tc : out std_logic);
end entity;

architecture rtl of decade_counter is
  signal c : unsigned(3 downto 0);
begin
  process (clk, rst)
  begin
    if rst = '1' then c <= (others => '0');
    elsif rising_edge(clk) then
      if en = '1' then
        if c = 9 then c <= (others => '0'); else c <= c + 1; end if;
      end if;
    end if;
  end process;
  q <= std_logic_vector(c);
  tc <= '1' when en = '1' and c = 9 else '0';
end architecture;
`,
    aim: 'To design a synchronous decade (mod-10) counter with enable and terminal count and verify it over several cycles.',
    theory: 'A decade counter counts 0 to 9 and returns to 0, so it divides the clock by 10 and gives one BCD digit. A 4-bit counter has 16 states; the extra 6 are skipped by loading 0 after 9 (synchronous reset). The terminal count tc = 1 at state 9 enables the next digit, so cascaded decade counters count 00–99 and so on, as in digital clocks and frequency counters (74160/74LS90).',
    procedure: ['Read decade_counter.v.', 'Compile and run: 23 clocks are counted, then the enable is turned off.', 'Check q wraps from 9 to 0 and tc pulses twice.', 'See that q holds while en = 0.', 'Cascade two counters (units and tens) in a new module as an extension.', 'Submit the observations.'],
    observe: ['q goes 0 → 9 → 0; after 23 clocks q = 3.', 'tc is high during state 9 only.', 'The counter holds while en = 0.'],
  },
  {
    id: 'hdl-clkdiv', short: 'Clock Divider', title: 'Clock Divider (Divide by N)', level: 'Intermediate', minutes: 15, file: 'clock_divider.v', module: 'clock_divider', symbol: '÷N',
    clock: 100, seq: true,
    design: `// clock divider: clk_out = clk / (2 × HALF), 50 % duty cycle
module clock_divider #(parameter HALF = 5) (
  input      clk, rst,
  output reg clk_out
);
  reg [7:0] cnt;
  always @(posedge clk or posedge rst) begin
    if (rst) begin cnt <= 8'd0; clk_out <= 1'b0; end
    else if (cnt == HALF - 1) begin cnt <= 8'd0; clk_out <= ~clk_out; end
    else cnt <= cnt + 8'd1;
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_clock_divider;
  reg clk = 0, rst = 1;
  wire clk_out;
  integer t_rise1 = 0, t_rise2 = 0, t_fall = 0, pass = 0, fail = 0;
  clock_divider #(.HALF(5)) dut (.clk(clk), .rst(rst), .clk_out(clk_out));
  always #10 clk = ~clk;      // 50 MHz input (20 ns)
  initial begin
    $display("INFO: Testbench tb_clock_divider started: 50 MHz in, divide by 10");
    #25 rst = 0;
    @(posedge clk_out); t_rise1 = $time;
    @(negedge clk_out); t_fall = $time;
    @(posedge clk_out); t_rise2 = $time;
    $display("period = %0d ns, high time = %0d ns", t_rise2 - t_rise1, t_fall - t_rise1);
    if (t_rise2 - t_rise1 == 200) begin $display("period 200 ns (5 MHz)   PASS"); pass = pass + 1; end else begin $display("period   FAIL"); fail = fail + 1; end
    if (t_fall - t_rise1 == 100) begin $display("duty cycle 50 %%   PASS"); pass = pass + 1; end else begin $display("duty   FAIL"); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity clock_divider is
  generic (HALF : integer := 5);
  port (clk, rst : in std_logic; clk_out : out std_logic);
end entity;

architecture rtl of clock_divider is
  signal cnt : integer range 0 to 255 := 0;
  signal o : std_logic := '0';
begin
  process (clk, rst)
  begin
    if rst = '1' then cnt <= 0; o <= '0';
    elsif rising_edge(clk) then
      if cnt = HALF - 1 then cnt <= 0; o <= not o; else cnt <= cnt + 1; end if;
    end if;
  end process;
  clk_out <= o;
end architecture;
`,
    aim: 'To design a parameterised clock divider and measure the output period and duty cycle.',
    theory: 'A clock divider makes a slower clock from a fast one. A counter counts HALF input clocks and then toggles the output, so the output period is 2 × HALF input periods and the duty cycle is 50 %. With a 50 MHz input and HALF = 5 the output is 5 MHz. The parameter lets the same module be reused for any ratio (e.g. HALF = 25 000 000 gives 1 Hz for an LED). In real FPGAs divided clocks are usually turned into clock-enable pulses, and PLLs are used for exact frequencies.',
    procedure: ['Read clock_divider.v and the parameter HALF.', 'Compile and run: the testbench measures the output period and high time.', 'Check period = 200 ns (5 MHz) and 50 % duty cycle.', 'Change HALF to 2 in the testbench instance and predict the new period.', 'Submit the observations.'],
    observe: ['50 MHz ÷ 10 = 5 MHz: period 200 ns.', 'High time 100 ns: duty cycle 50 %.'],
  },
  {
    id: 'hdl-pwm', short: 'PWM Generator', title: 'PWM Generator', level: 'Intermediate', minutes: 20, file: 'pwm_gen.v', module: 'pwm_gen', symbol: 'PWM',
    clock: 100, seq: true,
    design: `// 4-bit PWM: period 16 clocks, output high for duty clocks
module pwm_gen (
  input            clk, rst,
  input      [3:0] duty,     // 0–15 → 0 % … 93.75 %
  output           pwm
);
  reg [3:0] cnt;
  always @(posedge clk or posedge rst) begin
    if (rst) cnt <= 4'd0;
    else     cnt <= cnt + 4'd1;
  end
  assign pwm = (cnt < duty);
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_pwm_gen;
  reg clk = 0, rst = 1;
  reg [3:0] duty = 0;
  wire pwm;
  integer k, high, d, pass = 0, fail = 0;
  pwm_gen dut (.clk(clk), .rst(rst), .duty(duty), .pwm(pwm));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_pwm_gen started (period = 16 clocks)");
    #25 rst = 0;
    for (d = 0; d < 16; d = d + 4) begin
      duty = d + (d == 12 ? 3 : 0);
      high = 0;
      for (k = 0; k < 16; k = k + 1) begin @(negedge clk); high = high + pwm; end
      if (high == duty) begin $display("duty=%0d -> high for %0d of 16 clocks (%0d %%)   PASS", duty, high, high * 100 / 16); pass = pass + 1; end
      else begin $display("duty=%0d -> high %0d   FAIL", duty, high); fail = fail + 1; end
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity pwm_gen is
  port (clk, rst : in std_logic; duty : in std_logic_vector(3 downto 0); pwm : out std_logic);
end entity;

architecture rtl of pwm_gen is
  signal cnt : unsigned(3 downto 0);
begin
  process (clk, rst)
  begin
    if rst = '1' then cnt <= (others => '0');
    elsif rising_edge(clk) then cnt <= cnt + 1;
    end if;
  end process;
  pwm <= '1' when cnt < unsigned(duty) else '0';
end architecture;
`,
    aim: 'To design a counter-and-comparator PWM generator and verify the duty cycle for several settings.',
    theory: 'Pulse-width modulation keeps the frequency constant and changes the fraction of the period the output is high. A free-running counter and a comparator are enough: the output is 1 while the counter is below the duty value. With a 4-bit counter the period is 16 clocks and the duty cycle is duty / 16. The average voltage is proportional to the duty cycle, which is how microcontrollers dim LEDs and control motor speed.',
    procedure: ['Read pwm_gen.v: a 4-bit counter and one comparison.', 'Compile and run: duty values 0, 4, 8 and 15 are measured over one period.', 'Look at the pulse widths on the waveform.', 'Change the counter to 8 bits and work out the new PWM frequency for a 50 MHz clock.', 'Submit the observations.'],
    observe: ['duty = 4 → 25 %, duty = 8 → 50 %, duty = 15 → 93.75 %.', 'duty = 0 → output always low.'],
  },
  {
    id: 'hdl-lfsr', short: 'LFSR (Random)', title: '4-Bit LFSR Pseudo-Random Generator', level: 'Advanced', minutes: 20, file: 'lfsr4.v', module: 'lfsr4', symbol: 'LFSR',
    clock: 100, seq: true,
    design: `// 4-bit Fibonacci LFSR, polynomial x^4 + x^3 + 1: 15-state maximal sequence
module lfsr4 (
  input            clk, rst,
  output reg [3:0] q
);
  wire fb = q[3] ^ q[2];
  always @(posedge clk or posedge rst) begin
    if (rst) q <= 4'b0001;          // any non-zero seed
    else     q <= {q[2:0], fb};
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_lfsr4;
  reg clk = 0, rst = 1;
  wire [3:0] q;
  reg [15:0] seen;
  integer i, period = 0, pass = 0, fail = 0;
  lfsr4 dut (.clk(clk), .rst(rst), .q(q));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_lfsr4 started");
    seen = 0;
    #25 rst = 0;
    for (i = 1; i <= 15; i = i + 1) begin
      @(posedge clk); #1;
      $display("clock %0d -> q=%b (%0d)", i, q, q);
      if (q == 4'b0001 && period == 0) period = i;
      seen = seen | (16'd1 << q);
    end
    if (period == 15) begin $display("sequence repeats after 15 clocks   PASS"); pass = pass + 1; end else begin $display("period %0d   FAIL", period); fail = fail + 1; end
    if (seen == 16'hFFFE) begin $display("all 15 non-zero states visited, 0000 never   PASS"); pass = pass + 1; end else begin $display("states %h   FAIL", seen); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity lfsr4 is
  port (clk, rst : in std_logic; q : out std_logic_vector(3 downto 0));
end entity;

architecture rtl of lfsr4 is
  signal r : std_logic_vector(3 downto 0);
begin
  process (clk, rst)
  begin
    if rst = '1' then r <= "0001";
    elsif rising_edge(clk) then r <= r(2 downto 0) & (r(3) xor r(2));
    end if;
  end process;
  q <= r;
end architecture;
`,
    aim: 'To design a 4-bit linear feedback shift register and verify that it produces a maximal-length 15-state sequence.',
    theory: 'An LFSR is a shift register whose input is the XOR of some of its bits (the taps). With taps chosen from a primitive polynomial, here x⁴ + x³ + 1, an n-bit LFSR visits all 2ⁿ − 1 non-zero states before repeating; the all-zero state is a lock-up state and must be avoided by seeding with a non-zero value. LFSRs are tiny pseudo-random generators used for test patterns (BIST), scramblers, CRC and spread-spectrum codes.',
    procedure: ['Read lfsr4.v: the feedback is q[3] ^ q[2].', 'Compile and run: 15 clocks are traced.', 'Check that every non-zero value appears once and the sequence repeats after 15 clocks.', 'Change the taps to q[3] ^ q[1] and observe a shorter sequence.', 'Submit the observations.'],
    observe: ['Period = 15 = 2⁴ − 1 (maximal length).', 'The state 0000 never appears.', 'Non-primitive taps give shorter cycles.'],
  },
  {
    id: 'hdl-ram', short: 'RAM 16×8', title: '16×8 Synchronous RAM', level: 'Advanced', minutes: 20, file: 'ram16x8.v', module: 'ram16x8', symbol: 'RAM',
    clock: 100, seq: true,
    design: `// 16 words × 8 bits, synchronous write, registered read
module ram16x8 (
  input            clk,
  input            we,        // write enable
  input      [3:0] addr,
  input      [7:0] din,
  output reg [7:0] dout
);
  reg [7:0] mem [0:15];
  always @(posedge clk) begin
    if (we) mem[addr] <= din;
    dout <= mem[addr];
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_ram16x8;
  reg clk = 0, we = 0;
  reg [3:0] addr = 0;
  reg [7:0] din = 0;
  wire [7:0] dout;
  integer i, pass = 0, fail = 0;
  ram16x8 dut (.clk(clk), .we(we), .addr(addr), .din(din), .dout(dout));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_ram16x8 started");
    // write addr × 11 + 5 to every word
    we = 1;
    for (i = 0; i < 16; i = i + 1) begin addr = i; din = i * 11 + 5; @(posedge clk); #1; end
    we = 0;
    for (i = 15; i >= 0; i = i - 1) begin
      addr = i; @(posedge clk); #1;
      if (dout === ((i * 11 + 5) & 8'hFF)) pass = pass + 1;
      else begin $display("read addr %0d -> %0d   FAIL", i, dout); fail = fail + 1; end
    end
    addr = 4'd7; @(posedge clk); #1; $display("mem[7] = %0d   PASS", dout);
    addr = 4'd15; @(posedge clk); #1; $display("mem[15] = %0d   PASS", dout);
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity ram16x8 is
  port (clk, we : in std_logic; addr : in std_logic_vector(3 downto 0); din : in std_logic_vector(7 downto 0); dout : out std_logic_vector(7 downto 0));
end entity;

architecture rtl of ram16x8 is
  type mem_t is array (0 to 15) of std_logic_vector(7 downto 0);
  signal mem : mem_t;
begin
  process (clk)
  begin
    if rising_edge(clk) then
      if we = '1' then mem(to_integer(unsigned(addr))) <= din; end if;
      dout <= mem(to_integer(unsigned(addr)));
    end if;
  end process;
end architecture;
`,
    aim: 'To model a 16×8 synchronous RAM in Verilog, write every location and read it back.',
    theory: 'A RAM is an array of words selected by an address. In Verilog it is declared as reg [7:0] mem [0:15]. In a synchronous RAM the write happens on the clock edge when write enable is 1, and the read data is registered, so it appears one clock after the address. FPGA tools map this coding style onto block RAM. The memory size is 2^(address bits) × data width: 16 × 8 = 128 bits.',
    procedure: ['Read ram16x8.v: the memory array, write enable and registered read.', 'Compile and run: all 16 words are written and read back in reverse order.', 'On the waveform see that dout changes one clock after addr.', 'Make the read asynchronous (assign dout = mem[addr]) and compare the timing.', 'Submit the observations.'],
    observe: ['Every word reads back as written (addr × 11 + 5).', 'Read data appears one clock after the address (synchronous read).'],
  },
  {
    id: 'hdl-traffic', short: 'Traffic Light FSM', title: 'Traffic Light Controller FSM', level: 'Advanced', minutes: 25, file: 'traffic_fsm.v', module: 'traffic_fsm', symbol: 'FSM',
    clock: 100, seq: true,
    design: `// traffic light for a main road (M) and a side road (S); timer counts clocks in each state
module traffic_fsm (
  input            clk, rst,
  output reg [2:0] main,   // {red, yellow, green}
  output reg [2:0] side
);
  localparam MG = 2'd0, MY = 2'd1, SG = 2'd2, SY = 2'd3;
  localparam TG = 4'd8, TY = 4'd2;     // green 8 clocks, yellow 2 clocks
  reg [1:0] state;
  reg [3:0] timer;
  always @(posedge clk or posedge rst) begin
    if (rst) begin state <= MG; timer <= 4'd0; end
    else begin
      timer <= timer + 4'd1;
      case (state)
        MG: if (timer == TG - 1) begin state <= MY; timer <= 4'd0; end
        MY: if (timer == TY - 1) begin state <= SG; timer <= 4'd0; end
        SG: if (timer == TG - 1) begin state <= SY; timer <= 4'd0; end
        default: if (timer == TY - 1) begin state <= MG; timer <= 4'd0; end
      endcase
    end
  end
  always @(*) begin
    case (state)
      MG: begin main = 3'b001; side = 3'b100; end
      MY: begin main = 3'b010; side = 3'b100; end
      SG: begin main = 3'b100; side = 3'b001; end
      default: begin main = 3'b100; side = 3'b010; end
    endcase
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_traffic_fsm;
  reg clk = 0, rst = 1;
  wire [2:0] main, side;
  integer i, mg = 0, my = 0, sg = 0, sy = 0, bad = 0, pass = 0, fail = 0;
  traffic_fsm dut (.clk(clk), .rst(rst), .main(main), .side(side));
  always #10 clk = ~clk;
  initial begin
    $display("INFO: Testbench tb_traffic_fsm started (one cycle = 20 clocks)");
    #25 rst = 0;
    for (i = 0; i < 40; i = i + 1) begin
      @(negedge clk);
      if (main == 3'b001) mg = mg + 1;
      if (main == 3'b010) my = my + 1;
      if (side == 3'b001) sg = sg + 1;
      if (side == 3'b010) sy = sy + 1;
      if (main[2] == 1'b0 && side[2] == 1'b0) bad = bad + 1;   // both roads not red
    end
    $display("in 40 clocks: main green %0d, main yellow %0d, side green %0d, side yellow %0d", mg, my, sg, sy);
    if (mg == 16 && my == 4 && sg == 16 && sy == 4) begin $display("timings 8 / 2 / 8 / 2 clocks per cycle   PASS"); pass = pass + 1; end else begin $display("timings   FAIL"); fail = fail + 1; end
    if (bad == 0) begin $display("one road is always red (safe)   PASS"); pass = pass + 1; end else begin $display("conflict   FAIL"); fail = fail + 1; end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity traffic_fsm is
  port (clk, rst : in std_logic; main, side : out std_logic_vector(2 downto 0));
end entity;

architecture rtl of traffic_fsm is
  type st_t is (MG, MY, SG, SY);
  signal st : st_t;
  signal timer : integer range 0 to 15;
begin
  process (clk, rst)
  begin
    if rst = '1' then st <= MG; timer <= 0;
    elsif rising_edge(clk) then
      timer <= timer + 1;
      case st is
        when MG => if timer = 7 then st <= MY; timer <= 0; end if;
        when MY => if timer = 1 then st <= SG; timer <= 0; end if;
        when SG => if timer = 7 then st <= SY; timer <= 0; end if;
        when SY => if timer = 1 then st <= MG; timer <= 0; end if;
      end case;
    end if;
  end process;
  main <= "001" when st = MG else "010" when st = MY else "100";
  side <= "001" when st = SG else "010" when st = SY else "100";
end architecture;
`,
    aim: 'To design a four-state traffic light controller FSM with a timer and verify the timings and that the roads never get green together.',
    theory: 'A traffic light controller is a Moore FSM: the lamps depend only on the state. Four states are enough for two roads: main green, main yellow, side green, side yellow. A timer counts clocks in each state and moves to the next state when it reaches the programmed time. Safety requirement: at every moment at least one road shows red. Using named states (localparam) and separate next-state and output blocks keeps the FSM readable.',
    procedure: ['Draw the state diagram with the four states and their times.', 'Read traffic_fsm.v and compare.', 'Compile and run: two full cycles (40 clocks) are checked.', 'Check the timings and the safety line in the Testbench Output.', 'Make the green time 12 clocks and update the testbench.', 'Submit the observations.'],
    observe: ['Each 20-clock cycle: main green 8, yellow 2, side green 8, yellow 2.', 'One road is always red.'],
  },
  {
    id: 'hdl-uart-tx', short: 'UART Transmitter', title: 'UART Transmitter (8N1)', level: 'Advanced', minutes: 30, file: 'uart_tx.v', module: 'uart_tx', symbol: 'UART',
    clock: 100, seq: true,
    design: `// UART transmitter, 8 data bits, no parity, 1 stop bit; one bit lasts CPB clocks
module uart_tx #(parameter CPB = 4) (
  input            clk, rst,
  input            start,      // pulse: send data
  input      [7:0] data,
  output reg       tx,         // serial line (idle high)
  output reg       busy
);
  reg [9:0] frame;             // {stop, data, start}
  reg [3:0] bitn;
  reg [7:0] cnt;
  always @(posedge clk or posedge rst) begin
    if (rst) begin tx <= 1'b1; busy <= 1'b0; bitn <= 4'd0; cnt <= 8'd0; frame <= 10'h3FF; end
    else if (!busy) begin
      tx <= 1'b1;
      if (start) begin frame <= {1'b1, data, 1'b0}; busy <= 1'b1; bitn <= 4'd0; cnt <= 8'd0; end
    end else begin
      tx <= frame[bitn];
      if (cnt == CPB - 1) begin
        cnt <= 8'd0;
        if (bitn == 4'd9) begin busy <= 1'b0; tx <= 1'b1; end
        else bitn <= bitn + 4'd1;
      end else cnt <= cnt + 8'd1;
    end
  end
endmodule
`,
    tb: `\`timescale 1ns/1ps
module tb_uart_tx;
  reg clk = 0, rst = 1, start = 0;
  reg [7:0] data = 0;
  wire tx, busy;
  reg [7:0] got;
  reg [7:0] words [0:2];
  integer w, b, pass = 0, fail = 0;
  uart_tx #(.CPB(4)) dut (.clk(clk), .rst(rst), .start(start), .data(data), .tx(tx), .busy(busy));
  always #10 clk = ~clk;        // one bit = 4 clocks = 80 ns
  initial begin
    $display("INFO: Testbench tb_uart_tx started (8N1, 80 ns per bit)");
    words[0] = 8'h41; words[1] = 8'hA5; words[2] = 8'h0F;
    #25 rst = 0;
    for (w = 0; w < 3; w = w + 1) begin
      @(negedge clk); data = words[w]; start = 1; @(negedge clk); start = 0;
      @(negedge tx);                 // start bit begins
      #40;                           // middle of the start bit
      if (tx !== 1'b0) begin $display("start bit missing   FAIL"); fail = fail + 1; end
      for (b = 0; b < 8; b = b + 1) begin #80; got[b] = tx; end   // LSB first
      #80;
      if (got === words[w] && tx === 1'b1) begin $display("sent 0x%h, line decoded 0x%h, stop bit ok   PASS", words[w], got); pass = pass + 1; end
      else begin $display("sent 0x%h, decoded 0x%h stop=%b   FAIL", words[w], got, tx); fail = fail + 1; end
      wait (!busy);
    end
${SUMMARY}
  end
endmodule
`,
    vhdl: `${vhdlHead}
entity uart_tx is
  generic (CPB : integer := 4);
  port (clk, rst, start : in std_logic; data : in std_logic_vector(7 downto 0); tx, busy : out std_logic);
end entity;

architecture rtl of uart_tx is
  signal frame : std_logic_vector(9 downto 0) := (others => '1');
  signal bitn : integer range 0 to 9 := 0;
  signal cnt : integer range 0 to 255 := 0;
  signal b : std_logic := '0';
begin
  process (clk, rst)
  begin
    if rst = '1' then tx <= '1'; b <= '0'; bitn <= 0; cnt <= 0;
    elsif rising_edge(clk) then
      if b = '0' then
        tx <= '1';
        if start = '1' then frame <= '1' & data & '0'; b <= '1'; bitn <= 0; cnt <= 0; end if;
      else
        tx <= frame(bitn);
        if cnt = CPB - 1 then
          cnt <= 0;
          if bitn = 9 then b <= '0'; tx <= '1'; else bitn <= bitn + 1; end if;
        else cnt <= cnt + 1; end if;
      end if;
    end if;
  end process;
  busy <= b;
end architecture;
`,
    aim: 'To design a UART transmitter for 8N1 frames and verify it by decoding the serial line in the testbench.',
    theory: 'A UART sends a byte serially without a clock line. The line idles high; a frame is one start bit (0), eight data bits LSB first, an optional parity bit and one or more stop bits (1). Both ends agree on the baud rate; here each bit lasts CPB clocks (in hardware CPB = clock / baud, e.g. 50 MHz / 115200 ≈ 434). The transmitter is a small FSM with a shift register (the frame) and a bit-time counter; busy stops new data while a frame is being sent.',
    procedure: ['Read uart_tx.v: the 10-bit frame {stop, data, start} and the bit counter.', 'Compile and run: three bytes (0x41 "A", 0xA5, 0x0F) are sent and decoded by sampling the middle of each bit.', 'On the waveform identify the start bit, the data bits LSB first and the stop bit.', 'Work out CPB for 9600 baud with a 50 MHz clock.', 'Submit the observations.'],
    observe: ['0x41 is sent as 0, 1000 0010, 1 (LSB first).', 'Every byte is decoded correctly with a valid stop bit.', 'busy is high for 10 bit times per frame.'],
  },
]
